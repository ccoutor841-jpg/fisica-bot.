import assert from 'node:assert/strict';
import { catalog, countCommands } from './catalog.js';
const names = catalog.flatMap((group) => group.commands.map((command) => command.name));
assert.ok(countCommands() > 100, 'O catálogo precisa conter mais de 100 comandos.');
assert.equal(new Set(names).size, names.length, 'Não deve haver comandos duplicados.');
assert.ok(catalog.length >= 8, 'O menu precisa conter várias categorias.');
console.log(`✅ Física Bot: ${countCommands()} comandos em ${catalog.length} categorias; sem duplicidade.`);