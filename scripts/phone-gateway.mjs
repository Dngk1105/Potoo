// One HTTPS address for the whole local stack, so phones on the same Wi-Fi can use it. Browsers only
// open the camera on HTTPS, and a page on HTTPS may only call HTTPS.
// Used by `npm run dev:phone` (scripts/dev-all.mjs). Never for staging or main.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import http2 from "node:http2";
import { isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";

export const GATEWAY_PORT = 3443;
const NEXT_PORT = 3000;
const CA_PATH = "/phone-ca.crt";
const DIR = path.resolve(".phone");
const VIRTUAL =
  /vethernet|wsl|docker|virtualbox|vmware|bluetooth|loopback|warp|tailscale|zerotier/i;

/** Address of this machine on the local network, or PHONE_HOST when that guess is wrong. */
export function findLanAddress() {
  const chosen = process.env.PHONE_HOST;
  if (chosen) {
    if (!isIPv4(chosen)) throw new Error("PHONE_HOST must be an IPv4 address");
    return chosen;
  }
  const found = Object.entries(networkInterfaces())
    .filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, addresses]) => addresses ?? [])
    .filter(({ family, internal, address }) => {
      return family === "IPv4" && !internal && !address.startsWith("169.254.");
    })
    .map(({ address }) => address);
  const address = found.find((ip) => ip.startsWith("192.168.")) ?? found[0];
  if (!address) throw new Error("No local network found. Connect to Wi-Fi, or set PHONE_HOST");
  return address;
}

function findOpenssl() {
  const candidates = [
    "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe",
    "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
    "/usr/bin/openssl",
    "/opt/homebrew/bin/openssl",
  ];
  const openssl = candidates.find((file) => existsSync(file));
  if (!openssl) throw new Error("openssl not found. It comes with Git for Windows");
  return openssl;
}

/**
 * A certificate for `address`, signed by a certificate authority made on this machine. A phone may
 * trust that authority, so it is limited to local addresses.
 */
export function prepareCertificate(address) {
  const file = (name) => path.join(DIR, name);
  const certificate = {
    ca: file("ca.crt"),
    key: file(`${address}.key`),
    cert: file(`${address}.crt`),
  };
  if (Object.values(certificate).every((one) => existsSync(one))) return certificate;

  mkdirSync(DIR, { recursive: true });
  const openssl = findOpenssl();
  const run = (...args) => {
    const result = spawnSync(openssl, args, { encoding: "utf8" });
    if (result.status !== 0) throw new Error(`openssl ${args[0]} failed: ${result.stderr}`);
  };
  const config = file("openssl.cnf");
  writeFileSync(
    config,
    `[req]
distinguished_name = dn
prompt = no
[dn]
CN = Potoo local ${address}
[ca]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign
subjectKeyIdentifier = hash
nameConstraints = critical, permitted;IP:192.168.0.0/255.255.0.0, permitted;IP:10.0.0.0/255.0.0.0, permitted;IP:172.16.0.0/255.240.0.0, permitted;DNS:localhost
[leaf]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature
extendedKeyUsage = serverAuth
subjectAltName = IP:${address}
`,
  );
  const newKey = (name) => [
    "-newkey",
    "ec",
    "-pkeyopt",
    "ec_paramgen_curve:P-256",
    "-nodes",
    "-keyout",
    file(name),
  ];
  if (!existsSync(certificate.ca)) {
    run(
      "req",
      "-x509",
      "-config",
      config,
      "-extensions",
      "ca",
      ...newKey("ca.key"),
      "-days",
      "365",
      "-out",
      certificate.ca,
    );
  }
  const request = file("leaf.csr");
  run("req", "-new", "-config", config, ...newKey(`${address}.key`), "-out", request);
  const signed = ["-CA", certificate.ca, "-CAkey", file("ca.key"), "-CAcreateserial"];
  run(
    "x509",
    "-req",
    "-in",
    request,
    ...signed,
    "-extfile",
    config,
    "-extensions",
    "leaf",
    "-days",
    "365",
    "-out",
    certificate.cert,
  );
  return certificate;
}

/** Which local service answers a path. The paths of the three do not overlap. */
export function portFor(url) {
  if (/^\/(?:auth|rest|storage|graphql|functions)\/v1(?:[/?]|$)/.test(url)) return 54321;
  if (/^\/(?:rtc|twirp)(?:[/?]|$)/.test(url)) return 7880;
  return NEXT_PORT;
}

const agent = new http.Agent({ keepAlive: true });

/** Next.js only knows itself as localhost, and refuses to be changed by pages of another origin. */
function headersFor(request, port) {
  // HTTP/2 has its own headers, with names that HTTP/1 does not allow.
  const own = Object.entries(request.headers).filter(([name]) => !name.startsWith(":"));
  const headers = Object.fromEntries(own);
  const host = request.headers[":authority"] ?? headers.host;
  if (port !== NEXT_PORT) return { ...headers, host, "x-forwarded-proto": "https" };
  const isOwnPage = headers.origin === `https://${host}`;
  return {
    ...headers,
    host: `localhost:${NEXT_PORT}`,
    ...(isOwnPage && { origin: `http://localhost:${NEXT_PORT}` }),
  };
}

function proxied(request) {
  const port = portFor(request.url);
  return {
    host: "127.0.0.1",
    port,
    method: request.method,
    path: request.url,
    headers: headersFor(request, port),
  };
}

/** Of one connection, so meaningless on the other. */
const HOP_BY_HOP = ["connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection"];

function forward(request, response) {
  const upstream = http.request({ ...proxied(request), agent }, (answer) => {
    const headers = { ...answer.headers };
    for (const name of HOP_BY_HOP) delete headers[name];
    response.writeHead(answer.statusCode, headers);
    answer.pipe(response);
  });
  upstream.on("error", () => {
    if (!response.headersSent) response.writeHead(502, { "content-type": "text/plain" });
    response.end("The local server is not ready yet");
  });
  response.on("close", () => upstream.destroy());
  request.pipe(upstream);
}

/** WebSockets: LiveKit signalling and hot reload. */
function forwardUpgrade(request, socket, head) {
  const upstream = http.request(proxied(request));
  const close = () => {
    upstream.destroy();
    socket.destroy();
  };
  socket.on("error", close);
  upstream.on("error", close);
  upstream.on("response", close);
  upstream.on("upgrade", (answer, remote, remoteHead) => {
    const lines = [];
    for (let i = 0; i < answer.rawHeaders.length; i += 2)
      lines.push(`${answer.rawHeaders[i]}: ${answer.rawHeaders[i + 1]}`);
    socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join("\r\n")}\r\n\r\n`);
    socket.write(remoteHead);
    remote.write(head);
    remote.on("error", close);
    remote.on("close", close);
    socket.on("close", close);
    remote.pipe(socket).pipe(remote);
  });
  upstream.end();
}

export function startGateway({ ca, key, cert }) {
  // HTTP/2: a phone checks an unknown certificate anew for each connection, and needs only one here.
  const server = http2.createSecureServer(
    { key: readFileSync(key), cert: readFileSync(cert), allowHTTP1: true },
    (request, response) => {
      if (request.url !== CA_PATH) return forward(request, response);
      response.writeHead(200, { "content-type": "application/x-x509-ca-cert" });
      response.end(readFileSync(ca));
    },
  );
  server.keepAliveTimeout = 120_000;
  server.on("upgrade", forwardUpgrade);
  server.on("sessionError", () => {});
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(GATEWAY_PORT, "0.0.0.0", () => resolve(server));
  });
}

export function printInstructions(address) {
  const url = `https://${address}:${GATEWAY_PORT}`;
  console.log(`
[dev:phone] Open on the phone AND on this computer: ${url}
[dev:phone] The browser warns about the certificate once: choose Advanced, then continue.
[dev:phone] To stop the warning for good, install ${url}${CA_PATH} on the phone.
[dev:phone] Sign in with a sample account; Google does not accept a local address.
`);
}
