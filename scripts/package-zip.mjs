import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const distDir = path.resolve("dist");
const outZip = path.resolve("package.zip");

if (!fs.existsSync(distDir)) {
  console.error("dist/ directory does not exist. Run npm run build first.");
  process.exit(1);
}

if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

if (process.platform === "win32") {
  const psScript = `
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $dist = [System.IO.Path]::GetFullPath($env:DIST_DIR)
    $zip = [System.IO.Compression.ZipFile]::Open($env:OUT_ZIP, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
      Get-ChildItem -Path $dist -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($dist.Length).TrimStart('\\', '/').Replace('\\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
      }
    } finally {
      $zip.Dispose()
    }
  `;
  execFileSync("powershell.exe", ["-NoProfile", "-Command", psScript], {
    stdio: "inherit",
    env: { ...process.env, DIST_DIR: distDir, OUT_ZIP: outZip },
  });
} else {
  execFileSync("zip", ["-r", outZip, "."], { cwd: distDir, stdio: "inherit" });
}

console.log(`Created ${outZip}`);
