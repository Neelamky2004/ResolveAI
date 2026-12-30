const {chromium}=require("playwright")
;(async()=>{
const browser=await chromium.launch({channel:"msedge",headless:true})
try{
const page=await browser.newPage();page.setDefaultTimeout(30000)
await page.goto("http://127.0.0.1:8766")
await page.getByText("Recent incidents").waitFor()
await page.getByRole("button",{name:/Customer portal TLS failure/}).click()
await page.getByRole("button",{name:/Run (agent analysis|analysis again)/}).click()
await page.getByText("KB-102",{exact:false}).first().waitFor()
await page.getByText("Human review required").waitFor()
await page.getByRole("button",{name:"Approve review"}).click()
await page.getByText("Approved",{exact:true}).first().waitFor()
for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});if(!(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)))throw Error("overflow "+width)}
await page.setViewportSize({width:1440,height:900});await page.screenshot({path:"dashboard.png",fullPage:true})
await page.getByRole("button",{name:/Analytics/}).click()
await page.getByText("Incident history").waitFor()
console.log("PASS: analysis, retrieval, approval, analytics and responsive widths")
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

