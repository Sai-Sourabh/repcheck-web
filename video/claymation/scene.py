import sys, subprocess, os
from playwright.sync_api import sync_playwright
name,t0,t1=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); tmp=f"seg/{name}.part.mp4"
ff=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","image2pipe","-framerate","30","-c:v","mjpeg","-i","-","-c:v","libx264","-preset","veryfast","-crf","16","-pix_fmt","yuv420p","-r","30",tmp],stdin=subprocess.PIPE)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(viewport={"width":1080,"height":1920}); pg.goto("file:///home/claude/clay/edit/page.html"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(500)
    c=pg.locator("canvas")
    for n in range(round(t0*30),round(t1*30)):
        pg.evaluate(f"render({n/30})"); ff.stdin.write(c.screenshot(type="jpeg",quality=94))
    b.close()
ff.stdin.close()
sys.exit(0 if ff.wait()==0 and not os.replace(tmp,f"seg/{name}.mp4") else 1)
