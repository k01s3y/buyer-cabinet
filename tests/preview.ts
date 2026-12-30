import { preview } from 'vite'

export default async function serveBuild() {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4183, strictPort: true } })
  return () => server.close()
}
