# Invitations KOWO

- Format mobile recommandé pour les nouveaux partages : `https://getkowo.com/invite/CODE`. Expo Router utilise `app/invite/[code].tsx`.
- Les anciens liens `/invite/?code=CODE` passent par la page web sur iOS après actualisation de l’association Apple. Le bouton déclenche `kowo://invite/CODE` sur action explicite.
- Si l’app intercepte encore l’ancien lien, partager `https://getkowo.com/join/?code=CODE`. Cette page est générée depuis la même source, hors du préfixe associé. Garder les codes réels hors des journaux de test.
- Sans application installée, GitHub Pages sert 404.html pour /invite/CODE. Le script transfère le code à /join/. Le téléchargement et la copie manuelle y restent disponibles.
- Conserver les deux fichiers Apple identiques. Ne pas modifier le certificat Android sans vérifier la signature Play.
- L’application doit aussi accepter /invite?code=CODE et /invite/?code=CODE directement, notamment sur Android. Vérifier l’ouverture à froid, à chaud et après authentification sur appareils physiques avant publication mobile.
