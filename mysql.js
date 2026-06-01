/**
 * MySQL DDL Schema Parser
 */

function cleanSql(sql) {
  if (typeof sql !== 'string') return '';
  // Remove block comments
  let cleaned = sql.replace(/\/\*[\s\S]*?\*\//g, '');
  // Remove inline comments
  cleaned = cleaned.split('\n').map(line => {
    const index = line.indexOf('--');
    if (index !== -1) {
      return line.substring(0, index);
    }
    // MySQL can also use # for comments
    const hashIndex = line.indexOf('#');
    if (hashIndex !== -1) {
      return line.substring(0, hashIndex);
    }
    return line;
  }).join('\n');
  return cleaned;
}

function splitByTopLevelCommas(text) {
  const parts = [];
  let current = '';
  let parenDepth = 0;
  let inString = false;
  let stringChar = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    
    // Handle string boundaries to ignore commas/parens in strings
    if ((char === "'" || char === '"' || char === '`') && (i === 0 || text[i-1] !== '\\')) {
      if (!inString) {
        inString = true;
        stringChar = char;
      } else if (char === stringChar) {
        inString = false;
      }
    }

    if (!inString) {
      if (char === '(') parenDepth++;
      else if (char === ')') parenDepth--;
    }

    if (char === ',' && parenDepth === 0 && !inString) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) {
    parts.push(current.trim());
  }
  return parts;
}

function parse(sql) {
  const columns = [];
  try {
    const cleaned = cleanSql(sql);
    
    // MySQL CREATE TABLE match (case-insensitive)
    const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)\s*\(([\s\S]*?)\)(?:\s*;|\s+ENGINE|\s+CHARSET|\s+COLLATE|$)/gi;
    
    let match;
    while ((match = createTableRegex.exec(cleaned)) !== null) {
      let tableName = match[1].replace(/[`"']/g, '').trim();
      
      // Split table contents by top-level commas
      const lines = splitByTopLevelCommas(match[2]);
      
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        
        // Skip constraints and keys
        const upper = trimmed.toUpperCase();
        if (
          upper.startsWith('CONSTRAINT') ||
          upper.startsWith('PRIMARY KEY') ||
          upper.startsWith('FOREIGN KEY') ||
          upper.startsWith('UNIQUE KEY') ||
          upper.startsWith('KEY') ||
          upper.startsWith('INDEX') ||
          upper.startsWith('CHECK') ||
          upper.startsWith('SPATIAL') ||
          upper.startsWith('FULLTEXT')
        ) {
          continue;
        }
        
        // Column definition: `name` type [constraints]
        const spaceIndex = trimmed.search(/\s/);
        if (spaceIndex === -1) continue;
        
        const colNameRaw = trimmed.substring(0, spaceIndex);
        const colName = colNameRaw.replace(/[`"']/g, '').trim();
        if (!colName) continue;
        
        const colRest = trimmed.substring(spaceIndex).trim();
        
        // Extract data type: first word plus optional parenthesized size (e.g. varchar(255) or int)
        const typeMatch = colRest.match(/^([a-z0-9_]+(?:\s*\([^)]+\))?)/i);
        const datatype = typeMatch ? typeMatch[1].trim() : 'VARCHAR(255)';
        
        columns.push({
          table: tableName,
          column: colName,
          datatype: datatype
        });
      }
    }
  } catch (err) {
    console.error("MySQL parse error:", err);
  }
  return columns;
}

module.exports = { parse };
