-- Three more themes: birthday, beach, and Tết. Drawings are in public/themes.
insert into public.assets (id, owner_id, kind, name, storage_path, visibility, manifest) values
  ('f4a30000-0000-4000-8000-000000000021', null, 'frame', 'Tiệc 2', '', 'public',
   '{"version":1,"width":900,"height":1400,"overlay":"/themes/birthday/frame-2.svg","slots":[{"x":64,"y":80,"width":772,"height":540,"radius":28},{"x":64,"y":664,"width":772,"height":540,"radius":28}]}'),
  ('f4a30000-0000-4000-8000-000000000022', null, 'frame', 'Tiệc 4', '', 'public',
   '{"version":1,"width":1200,"height":1500,"overlay":"/themes/birthday/frame-4.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":28},{"x":624,"y":96,"width":504,"height":560,"radius":28},{"x":72,"y":704,"width":504,"height":560,"radius":28},{"x":624,"y":704,"width":504,"height":560,"radius":28}]}'),
  ('f4a30000-0000-4000-8000-000000000023', null, 'frame', 'Tiệc 6', '', 'public',
   '{"version":1,"width":1200,"height":2100,"overlay":"/themes/birthday/frame-6.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":28},{"x":624,"y":96,"width":504,"height":560,"radius":28},{"x":72,"y":704,"width":504,"height":560,"radius":28},{"x":624,"y":704,"width":504,"height":560,"radius":28},{"x":72,"y":1312,"width":504,"height":560,"radius":28},{"x":624,"y":1312,"width":504,"height":560,"radius":28}]}'),
  ('74e30000-0000-4000-8000-000000000002', null, 'theme', 'Sinh nhật', '', 'public',
   '{
  "version": 1,
  "pitch": "Bóng bay, bánh kem và một điều ước.",
  "frames": [
    "f4a30000-0000-4000-8000-000000000021",
    "f4a30000-0000-4000-8000-000000000022",
    "f4a30000-0000-4000-8000-000000000023"
  ],
  "scenes": [
    {
      "background": "/themes/birthday/day.svg",
      "foreground": "/themes/birthday/front.svg"
    },
    {
      "background": "/themes/birthday/disco.svg",
      "foreground": "/themes/birthday/front.svg"
    }
  ],
  "filters": [
    "pop",
    "warm"
  ],
  "stickers": [
    "/themes/birthday/cake.svg",
    "/themes/birthday/gift.svg",
    "/themes/birthday/balloon.svg"
  ],
  "accessories": [
    "party-hat",
    "sunglasses"
  ],
  "colors": {
    "background": "#ffe9f1",
    "foreground": "#4a1030",
    "card": "#ffffff",
    "primary": "#b8175a",
    "primary-foreground": "#ffffff",
    "secondary": "#ffd0e0",
    "muted-foreground": "#7c3a5a",
    "border": "#ffb9d2",
    "card-foreground": "#4a1030",
    "secondary-foreground": "#4a1030",
    "accent-foreground": "#4a1030",
    "muted": "#ffd0e0",
    "accent": "#ffd0e0",
    "ring": "#b8175a"
  },
  "poses": [
    "Thổi nến nào",
    "Ước đi, nhắm mắt lại",
    "Quẹt kem lên má",
    "Giơ quà lên",
    "Hát to vào",
    "Tung bông giấy",
    "Cụng ly",
    "Hôn gió"
  ],
  "sound": {
    "wave": "triangle",
    "tick": 784,
    "shot": 1568
  },
  "text": {
    "value": "Chúc mừng sinh nhật!",
    "font": "''Trebuchet MS'', ''Segoe UI'', sans-serif",
    "color": "#ffffff"
  },
  "countdown": "bounce"
}'),
  ('f4a30000-0000-4000-8000-000000000031', null, 'frame', 'Sóng 2', '', 'public',
   '{"version":1,"width":900,"height":1400,"overlay":"/themes/summer/frame-2.svg","slots":[{"x":64,"y":80,"width":772,"height":540,"radius":28},{"x":64,"y":664,"width":772,"height":540,"radius":28}]}'),
  ('f4a30000-0000-4000-8000-000000000032', null, 'frame', 'Sóng 4', '', 'public',
   '{"version":1,"width":1200,"height":1500,"overlay":"/themes/summer/frame-4.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":28},{"x":624,"y":96,"width":504,"height":560,"radius":28},{"x":72,"y":704,"width":504,"height":560,"radius":28},{"x":624,"y":704,"width":504,"height":560,"radius":28}]}'),
  ('f4a30000-0000-4000-8000-000000000033', null, 'frame', 'Sóng 6', '', 'public',
   '{"version":1,"width":1200,"height":2100,"overlay":"/themes/summer/frame-6.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":28},{"x":624,"y":96,"width":504,"height":560,"radius":28},{"x":72,"y":704,"width":504,"height":560,"radius":28},{"x":624,"y":704,"width":504,"height":560,"radius":28},{"x":72,"y":1312,"width":504,"height":560,"radius":28},{"x":624,"y":1312,"width":504,"height":560,"radius":28}]}'),
  ('74e30000-0000-4000-8000-000000000003', null, 'theme', 'Biển hè', '', 'public',
   '{
  "version": 1,
  "pitch": "Nắng, cát, và không ai phải lội nước.",
  "frames": [
    "f4a30000-0000-4000-8000-000000000031",
    "f4a30000-0000-4000-8000-000000000032",
    "f4a30000-0000-4000-8000-000000000033"
  ],
  "scenes": [
    {
      "background": "/themes/summer/day.svg",
      "foreground": "/themes/summer/front.svg"
    },
    {
      "background": "/themes/summer/sunset.svg",
      "foreground": "/themes/summer/front.svg"
    }
  ],
  "filters": [
    "warm",
    "pop"
  ],
  "stickers": [
    "/themes/summer/sun.svg",
    "/themes/summer/coconut.svg",
    "/themes/summer/starfish.svg"
  ],
  "accessories": [
    "sunglasses",
    "bunny-ears"
  ],
  "colors": {
    "background": "#e3f8fb",
    "foreground": "#083b46",
    "card": "#ffffff",
    "primary": "#00728a",
    "primary-foreground": "#ffffff",
    "secondary": "#c3eef4",
    "muted-foreground": "#2f6570",
    "border": "#9fdde7",
    "card-foreground": "#083b46",
    "secondary-foreground": "#083b46",
    "accent-foreground": "#083b46",
    "muted": "#c3eef4",
    "accent": "#c3eef4",
    "ring": "#00728a"
  },
  "poses": [
    "Lướt sóng nào",
    "Đeo kính, ngầu lên",
    "Nằm dài phơi nắng",
    "Té nước vào camera",
    "Uống dừa chung",
    "Nhảy lên",
    "Che nắng nhìn xa",
    "Cười rám nắng"
  ],
  "sound": {
    "wave": "sine",
    "tick": 659,
    "shot": 1175
  },
  "text": {
    "value": "Hè của tụi mình",
    "font": "''Trebuchet MS'', ''Segoe UI'', sans-serif",
    "color": "#ffffff"
  },
  "countdown": "bounce"
}'),
  ('f4a30000-0000-4000-8000-000000000041', null, 'frame', 'Xuân 2', '', 'public',
   '{"version":1,"width":900,"height":1400,"overlay":"/themes/tet/frame-2.svg","slots":[{"x":64,"y":80,"width":772,"height":540,"radius":28},{"x":64,"y":664,"width":772,"height":540,"radius":28}]}'),
  ('f4a30000-0000-4000-8000-000000000042', null, 'frame', 'Xuân 4', '', 'public',
   '{"version":1,"width":1200,"height":1500,"overlay":"/themes/tet/frame-4.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":28},{"x":624,"y":96,"width":504,"height":560,"radius":28},{"x":72,"y":704,"width":504,"height":560,"radius":28},{"x":624,"y":704,"width":504,"height":560,"radius":28}]}'),
  ('f4a30000-0000-4000-8000-000000000043', null, 'frame', 'Xuân 6', '', 'public',
   '{"version":1,"width":1200,"height":2100,"overlay":"/themes/tet/frame-6.svg","slots":[{"x":72,"y":96,"width":504,"height":560,"radius":28},{"x":624,"y":96,"width":504,"height":560,"radius":28},{"x":72,"y":704,"width":504,"height":560,"radius":28},{"x":624,"y":704,"width":504,"height":560,"radius":28},{"x":72,"y":1312,"width":504,"height":560,"radius":28},{"x":624,"y":1312,"width":504,"height":560,"radius":28}]}'),
  ('74e30000-0000-4000-8000-000000000004', null, 'theme', 'Tết', '', 'public',
   '{
  "version": 1,
  "pitch": "Hoa mai, hoa đào, áo mới và lì xì.",
  "frames": [
    "f4a30000-0000-4000-8000-000000000041",
    "f4a30000-0000-4000-8000-000000000042",
    "f4a30000-0000-4000-8000-000000000043"
  ],
  "scenes": [
    {
      "background": "/themes/tet/day.svg",
      "foreground": "/themes/tet/front.svg"
    },
    {
      "background": "/themes/tet/night.svg",
      "foreground": "/themes/tet/front.svg"
    }
  ],
  "filters": [
    "warm",
    "bright"
  ],
  "stickers": [
    "/themes/tet/lixi.svg",
    "/themes/tet/lantern.svg",
    "/themes/tet/banhchung.svg"
  ],
  "accessories": [
    "blush",
    "glasses"
  ],
  "colors": {
    "background": "#fff0dc",
    "foreground": "#4d0c12",
    "card": "#fffaf2",
    "primary": "#b3151f",
    "primary-foreground": "#ffffff",
    "secondary": "#ffdfae",
    "muted-foreground": "#7a3b2c",
    "border": "#f3c584",
    "card-foreground": "#4d0c12",
    "secondary-foreground": "#4d0c12",
    "accent-foreground": "#4d0c12",
    "muted": "#ffdfae",
    "accent": "#ffdfae",
    "ring": "#b3151f"
  },
  "poses": [
    "Chúc mừng năm mới",
    "Xin lì xì đi",
    "Chắp tay chúc Tết",
    "Ăn bánh chưng",
    "Khoe áo mới",
    "Đếm ngược giao thừa",
    "Cười như trúng số",
    "Ôm cả nhà"
  ],
  "sound": {
    "wave": "triangle",
    "tick": 880,
    "shot": 1760
  },
  "text": {
    "value": "Chúc mừng năm mới",
    "font": "''Trebuchet MS'', ''Segoe UI'', sans-serif",
    "color": "#ffd447"
  },
  "countdown": "bounce"
}')
on conflict (id) do nothing;
