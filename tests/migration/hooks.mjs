export async function resolve(specifier, context, next) {
  if (specifier === 'expo-sqlite') {
    return { url: new URL('./expo-sqlite-shim.mjs', import.meta.url).href, shortCircuit: true };
  }
  return next(specifier, context);
}
