const fs = require('fs');

const transcriptPath = 'C:\\Users\\jumph\\.gemini\\antigravity\\brain\\b2e1b39a-de07-4806-b912-cb933224ba4a\\.system_generated\\logs\\transcript_full.jsonl';
const targetFile = 'c:\\Users\\jumph\\Desktop\\싸이월드\\src\\pages\\Minihompi.tsx';

const transcript = fs.readFileSync(transcriptPath, 'utf8').trim().split('\n');
let fileContent = fs.readFileSync(targetFile, 'utf8');

const toolCalls = [];

for (const line of transcript) {
  try {
    const entry = JSON.parse(line);
    if (entry.tool_calls) {
      for (const call of entry.tool_calls) {
        if (call.name.includes('replace_file_content') || call.name.includes('write_to_file')) {
          const args = typeof call.arguments === 'string' ? JSON.parse(call.arguments) : call.arguments;
          if ((args.TargetFile && args.TargetFile.toLowerCase().includes('minihompi.tsx')) || (args.targetFile && args.targetFile.toLowerCase().includes('minihompi.tsx'))) {
             if (call.name.includes('write_to_file')) {
                 fileContent = args.CodeContent;
             } else {
                 toolCalls.push(args);
             }
          }
        }
      }
    }
  } catch (e) {}
}

console.log(`Found ${toolCalls.length} replace calls for Minihompi.tsx`);

for (const args of toolCalls) {
  let chunks = args.ReplacementChunks || [args];
  chunks = chunks.sort((a,b) => b.StartLine - a.StartLine);
  
  const lines = fileContent.split('\n');
  let newLines = [...lines];
  
  for (const chunk of chunks) {
    const startIdx = chunk.StartLine - 1;
    const endIdx = chunk.EndLine;
    const before = newLines.slice(0, startIdx);
    const after = newLines.slice(endIdx);
    newLines = [...before, chunk.ReplacementContent, ...after];
  }
  fileContent = newLines.join('\n');
}

fs.writeFileSync(targetFile, fileContent);
console.log('Successfully recovered Minihompi.tsx');
