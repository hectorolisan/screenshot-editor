export const SNIPPETS = {
  typescript: `type Ola = { altura: number; viento: number }

// ¿Se puede entrar hoy?
export function hayBaño({ altura, viento }: Ola) {
  if (viento > 25) return 'Mejor una cometa'
  return altura < 1.5 ? 'Al agua' : 'Trae la tabla'
}

const hoy = hayBaño({ altura: 1.2, viento: 18 })
console.log(hoy) // Al agua`,
}
