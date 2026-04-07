import './globals.css'

export const metadata = {
  title: 'RunCoach AI — Il tuo coach di running intelligente',
  description: 'News curate + coaching personalizzato basato su AI per runner di ogni livello.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  )
}
