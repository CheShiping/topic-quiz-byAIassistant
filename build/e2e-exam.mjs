import { chromium } from "playwright";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
function cached(){const b=join(process.env.LOCALAPPDATA||join(homedir(),"AppData","Local"),"ms-playwright");if(!existsSync(b))return[];return readdirSync(b).filter(d=>/^chromium-\d+$/.test(d)).sort((a,c)=>Number(c.split("-")[1])-Number(a.split("-")[1])).map(d=>join(b,d,"chrome-win64","chrome.exe")).filter(p=>existsSync(p));}
let browser;for(const p of [null,...cached()]){try{browser=await chromium.launch(p?{executablePath:p}:{});break;}catch{}}
const page=await browser.newPage({viewport:{width:1280,height:900}});
const errs=[]; page.on("pageerror",e=>errs.push("pageerror: "+e.message));
page.on("console",m=>{if(m.type()==="error")errs.push("console: "+m.text());});

// 导航顺序
const nav = await page.goto("http://127.0.0.1:4173/exam",{waitUntil:"networkidle"}).then(()=>page.locator("aside nav a").allTextContents());
console.log("左侧导航顺序:", nav.map(s=>s.split("\n")[0]).join(" → "));

await page.waitForSelector("text=① 选册",{timeout:20000});
await page.click("text=简答题专项");
await page.waitForSelector("text=③ 勾要答的原书题",{timeout:20000});
// 选小节
await page.click('button:has-text("计算机基础知识")');
await page.waitForTimeout(500);
// 勾前两题
const items = page.locator('li > button[aria-pressed]');
console.log("可选题数:", await items.count());
await items.nth(0).click();
await items.nth(1).click();
await page.waitForTimeout(300);
await page.screenshot({path:"build/shot-exam-pick.png",fullPage:true});
// 作答并评分
await page.locator("textarea").first().fill("计算机的发展阶段按电子元器件划分：电子管、晶体管、中小规模集成电路、大规模与超大规模集成电路。");
await page.click("text=提交评分");
await page.waitForSelector("text=下次这样答更稳",{timeout:120000});
await page.waitForTimeout(500);
await page.screenshot({path:"build/shot-exam-grade.png",fullPage:true});
console.log(errs.length?`错误: ${errs.slice(0,4).join(" | ")}`:"无控制台错误");
await browser.close();
