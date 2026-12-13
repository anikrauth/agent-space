for (const file of process.argv.slice(2)) {
  const mod = require(file);
  if (Object.keys(mod).length === 0) throw new Error(`${file}: require() returned no exports`);
}
