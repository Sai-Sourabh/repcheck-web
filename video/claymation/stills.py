import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(viewport={"width":1080,"height":1920}); pg.goto("file:///home/claude/clay/edit/page.html"); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(500)
    for t in sys.argv[1:]:
        pg.evaluate(f"render({t})"); pg.locator("canvas").screenshot(path=f"/tmp/st_{t}.jpg",type="jpeg",quality=85)
    b.close()
