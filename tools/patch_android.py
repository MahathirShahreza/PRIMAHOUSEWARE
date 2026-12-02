"""Menambal proyek Android hasil `npx cap add android`: izin, lalu-lintas http (sinkron ke laptop), ikon."""
import pathlib, re, sys
from PIL import Image

root = pathlib.Path("android/app/src/main")
man = root / "AndroidManifest.xml"
s = man.read_text()

perms = ["CAMERA", "VIBRATE", "POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM", "RECEIVE_BOOT_COMPLETED", "WAKE_LOCK", "ACCESS_NETWORK_STATE"]
add = "".join(f'    <uses-permission android:name="android.permission.{p}" />\n' for p in perms if f"android.permission.{p}" not in s)
if "android.hardware.camera" not in s:
    add += '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
s = s.replace("</manifest>", add + "</manifest>")
if "usesCleartextTraffic" not in s:
    s = s.replace("<application", '<application android:usesCleartextTraffic="true"', 1)
man.write_text(s)

# ikon launcher
src = pathlib.Path("tools/icons")
launcher, fg = Image.open(src / "launcher.png").convert("RGBA"), Image.open(src / "foreground.png").convert("RGBA")
n = 0
for d in (root / "res").glob("mipmap-*"):
    for name, img in (("ic_launcher.png", launcher), ("ic_launcher_round.png", launcher), ("ic_launcher_foreground.png", fg)):
        f = d / name
        if f.exists():
            size = Image.open(f).size
            img.resize(size, Image.LANCZOS).save(f)
            n += 1
print(f"Patch Android selesai (izin, cleartext, {n} ikon)")
