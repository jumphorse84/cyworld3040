import fs from 'fs';
const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

// Update frames prop passing to include noBreathing
content = content.replace(
  /frames=\{el.item.frames\}/g,
  `frames={el.item.frames}
                          noBreathing={el.item.noBreathing}`
);

fs.writeFileSync(path, content);
