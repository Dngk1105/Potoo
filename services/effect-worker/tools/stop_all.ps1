# Stops python processes started by the measurement tools (python only, so it never matches a shell).
Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object { $_.CommandLine -match 'potoo_worker\.main|sender\.py|fake_server\.py|probe\.py|cpu\.py' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
