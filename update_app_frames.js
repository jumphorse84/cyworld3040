import fs from 'fs';
const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

// Update standard sequence prop passing to include frames
content = content.replace(
  /heartSequence=\{el.item.heartSequence\}/g,
  `heartSequence={el.item.heartSequence}
                          frames={el.item.frames}`
);

fs.writeFileSync(path, content);
