const {chromium} = require('playwright');
(async () => { const b = await chromium.launch(); const pg = await b.newPage();
  await pg.goto('file://' + process.cwd() + '/checklist.html');
  await pg.pdf({path: 'site/business-checklist.pdf', format: 'Letter', printBackground: true, preferCSSPageSize: true});
  await b.close(); })();
