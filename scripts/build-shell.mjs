import { build, transform } from 'esbuild';
import { compile, compileModule } from 'svelte/compiler';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const styles = new Map();
const imports = {};
const allowed = /^(svelte(?:\/(?:internal\/client|internal\/disclose-version|internal\/init-operations|store|reactivity))?|svelte-fa|@fortawesome\/free-solid-svg-icons|\$shared\/types\/bench|\$shared\/paraglide\/messages\.js|\$features\/desktop-views\/sdk\/[a-z-]+)$/;
async function bundle(name, entries) {
  const result = await build({
    stdin: { contents: entries.map(x => `export {default as ${x}} from './${x}.svelte';`).join('\n'), resolveDir: root, sourcefile: `${name}.js` },
    bundle: true, write: false, format: 'cjs', platform: 'browser', target: 'es2022', minify: true, metafile: true,
    plugins: [{ name: 'bench', setup(b) {
      b.onResolve({filter: /^[^./]/}, args => {
        if (!allowed.test(args.path)) throw new Error(`Unsupported host import: ${args.path}`);
        return {path: args.path, external: true};
      });
      b.onLoad({filter: /\.svelte$/}, async args => {
        const filename = path.basename(args.path);
        const compiled = compile(await readFile(args.path, 'utf8'), {filename, generate: 'client', css: 'external', dev: false});
        if (compiled.css) styles.set(filename, compiled.css.code);
        return {contents: compiled.js.code, loader: 'js', resolveDir: path.dirname(args.path)};
      });
      b.onLoad({filter: /\.svelte\.ts$/}, async args => {
        const js = await transform(await readFile(args.path, 'utf8'), {loader: 'ts'});
        return {contents: compileModule(js.code, {filename: path.basename(args.path), generate: 'client', dev: false}).js.code, loader: 'js', resolveDir: path.dirname(args.path)};
      });
    }}],
  });
  imports[name] = [...new Set(Object.values(result.metafile.outputs).flatMap(o => o.imports.map(i => i.path)))].sort();
  return `(function(){const module={exports:{}};const exports=module.exports;${result.outputFiles[0].text}\nreturn module.exports;})()`;
}
const frame = await bundle('frame', ['FrameBenchSidebar']);
const app = await bundle('app', ['BenchShell','FrameBenchSidebar','BenchVoice','BenchAgentNavigation']);
const js = `(sdk)=>{const require=(id)=>{if(!(id in sdk))throw new Error('Missing Bench SDK module: '+id);const value=sdk[id];return typeof value==='object' && value!==null?Object.defineProperty({...value},'__esModule',{value:true}):value;};return sdk.frameOnly?${frame}:${app};}\n`;
const css = await postcss([tailwind({base: root, optimize: true})]).process(await readFile(path.join(root,'scripts/shell-theme.css'),'utf8'), {from: path.join(root,'scripts/shell-theme.css')});
await mkdir(path.join(root,'dist'), {recursive:true});
await writeFile(path.join(root,'dist/shell.js'), js);
await writeFile(path.join(root,'dist/shell.css'), `@scope (.intent-bench-shell) {\n${css.css}\n${[...styles].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v).join('\n')}\n}\n`);
await writeFile(path.join(root,'dist/shell-imports.json'), JSON.stringify(imports,null,2)+'\n');
console.log('Built independent app and frame factories; host wrapper requires class intent-bench-shell.');
