// node check/run/stories.mjs : the twelve stories of core.md, rebuilt from the page's text (no signing), must equal conformance/worlds/stories.json, and every answer in that
// file must read, in the page's notation, as the page says. A story exists once: on the page. node check/record/record.mjs writes the file.
process.env.FBNOSIGN = '1';
const { checkStories } = await import('../lib/stories.mjs'); const bad = await checkStories();
for (const m of bad.slice(0, 20)) console.log('  ' + m);
console.log(bad.length ? `stories.json is not what the page says (${bad.length} differences)` : 'stories.json is what the page says');
process.exit(bad.length ? 1 : 0);
