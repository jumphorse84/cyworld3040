const fs = require('fs');
const lines = fs.readFileSync('C:\\Users\\jumph\\Desktop\\싸이월드\\mobile_code.jsonl', 'utf8').trim().split('\n');
let longestReplacement = '';
for (const line of lines) {
  try {
    const entry = JSON.parse(line);
    if (entry.tool_calls) {
      for (const call of entry.tool_calls) {
        if (call.name.includes('replace_file_content') || call.name.includes('write_to_file')) {
          const args = typeof call.arguments === 'string' ? JSON.parse(call.arguments) : call.arguments;
          if (args.ReplacementChunks) {
            for (const chunk of args.ReplacementChunks) {
              if (chunk.ReplacementContent && chunk.ReplacementContent.includes('isMobile') && chunk.ReplacementContent.length > longestReplacement.length) {
                longestReplacement = chunk.ReplacementContent;
              }
            }
          }
        }
      }
    }
  } catch (e) {}
}

fs.writeFileSync('C:\\Users\\jumph\\Desktop\\싸이월드\\mobile_code_extracted.tsx', longestReplacement);
console.log('Extracted to mobile_code_extracted.tsx, length:', longestReplacement.length);
