import fs from 'fs';
const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

// Replace AnimatedSpriteCharacter with sequence props in both occurrences
content = content.replace(
  /<AnimatedSpriteCharacter width=\{el.item.width\} height=\{el.item.height\} icon=\{el.item.icon\} \/>/g,
  `<AnimatedSpriteCharacter 
                         width={el.item.width} 
                         height={el.item.height} 
                         icon={el.item.icon} 
                         idleSequence={el.item.idleSequence}
                         greetSequence={el.item.greetSequence}
                         heartSequence={el.item.heartSequence}
                       />`
);

fs.writeFileSync(path, content);
