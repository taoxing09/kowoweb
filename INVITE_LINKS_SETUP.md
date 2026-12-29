# Invitations KOWO

- Format avec code dans le chemin : `https://getkowo.com/invite/CODE`. Expo Router utilise `app/invite/[code].tsx`.
- Les anciens liens `/invite/?code=CODE` passent par la page web sur iOS après actualisation de l’association Apple. La page tente automatiquement après 150 ms, puis le bouton permet de relancer `kowo://invite/CODE`.
- Si l’app intercepte encore l’ancien lien, ouvrir `https://getkowo.com/join/` et y coller le code ou partager `https://getkowo.com/join/?code=CODE`. Cette page est générée depuis la même source, hors du préfixe associé. Garder les codes réels hors des journaux de test.
- Sans application installée, GitHub Pages sert 404.html pour /invite/CODE. Le script transfère le code à /join/. Le téléchargement et la copie manuelle y restent disponibles.
- Conserver les deux fichiers Apple identiques. Ne pas modifier le certificat Android sans vérifier la signature Play.

- Test web de secours sans lien personnalisé : ouvrir https://getkowo.com/join/ et coller un code de recette. Aucun code réel ne doit être ajouté au dépôt.
