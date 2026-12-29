# Publier cette version de getkowo.com

Le script `build-public.sh` prépare les pages, les ressources visuelles, le code destiné au navigateur et les fichiers d’association iOS et Android. Le script alimente le workflow GitHub Pages.

## Mettre à jour le dépôt

1. Reprendre le contenu du ZIP dans la branche de publication. Appliquer les suppressions indiquées ci-dessous si les anciens fichiers sont déjà suivis dans le dépôt. Une simple copie par-dessus laisserait ces fichiers dans la branche.
2. Vérifier que la source de publication GitHub Pages est bien GitHub Actions, puis laisser le workflow publier le site.
3. Vérifier les pages Ressources FR/EN, le pitch, les liens d’invitation et l’inaccessibilité des anciennes URL de fichiers sensibles. Les anciennes pages institutionnelles renvoient vers les demandes d’accès.

### Fichiers à retirer de la branche publique s’ils existent

- `kowo-v7-premium-polish.zip` et tout autre ZIP de travail contenant des dossiers privés.
- `KOWO_Compliance_Regulatory_Pack_v1.pptx` et les anciens PDF/PPTX dans `assets/documents/`.
- Les deux anciens fichiers `KOWO_Payment_Infrastructure_Requirements_v1*.pptx` dans `assets/`.
- `partners/institutional-partnership/KOWO_Institutional_Partnership_Brief_v2_Premium.pptx`.
- `create_deck.js`, `montage.png` et `pdf_montage.png`.
- Le répertoire `nda-service/` des anciennes intégrations NDA.

Si le dépôt est public, les anciens commits ou copies peuvent encore contenir ces fichiers. Leur retrait du déploiement n’efface pas les copies déjà distribuées. Examiner l’historique et les caches avant de considérer ces documents comme confidentiels.

## Demandes d’accès

Le pitch HTML public et le Brand Book restent accessibles. La fonction NDA utilise le projet web Supabase distinct kowo-web et la messagerie IONOS. La validation manuelle précède l’envoi du lien. Le [guide d’activation](supabase/ACTIVATION.md) décrit la migration, les fichiers privés, la configuration, les tests de mail et la mise en ligne.

## Cohérence produit

Le site distingue le suivi des contributions, l’intégration Stripe Connect sur les parcours EUR éligibles et le pilote de paiement en préparation au Bénin. Les descriptions utilisent les usages publiés dans les notes de version [App Store](https://apps.apple.com/fr/app/kowo/id6777103160) et [Google Play](https://play.google.com/store/apps/details?id=com.kowo.app). Vérifier les conditions affichées dans l’application avant toute annonce d’extension des paiements.
