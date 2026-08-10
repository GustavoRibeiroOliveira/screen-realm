# Atualiza a URL do túnel do servidor de socket na Vercel e redeploya - roda de novo a cada
# sessão de jogo, depois que o `cloudflared tunnel --url http://localhost:4000` imprimir a URL
# nova. Precisa do Vercel CLI instalado e logado (`npm i -g vercel`, `vercel login`, `vercel link`
# uma vez só, na primeira vez que usar este script).
#
# Uso: .\scripts\update-socket-url.ps1 -Url "https://palavras-aleatorias.trycloudflare.com"

param(
    [Parameter(Mandatory = $true)]
    [string]$Url
)

$Url = $Url.TrimEnd('/')

Write-Host "Atualizando NEXT_PUBLIC_SOCKET_URL e SOCKET_SERVER_URL para $Url ..."

# Remove o valor antigo (se existir) antes de adicionar o novo - `vercel env add` não sobrescreve
# uma variável já cadastrada, só ignora ou falha.
vercel env rm NEXT_PUBLIC_SOCKET_URL production --yes 2>$null
vercel env rm SOCKET_SERVER_URL production --yes 2>$null

$Url | vercel env add NEXT_PUBLIC_SOCKET_URL production
$Url | vercel env add SOCKET_SERVER_URL production

Write-Host "Disparando redeploy de produção (NEXT_PUBLIC_* só é aplicada em um build novo)..."
vercel --prod

Write-Host "Pronto. Espere o build terminar antes de chamar a galera pra sessão."
