# Activer les NDA KOWO sur l’infrastructure actuelle

Le site demeure sur GitHub Pages et le domaine reste chez IONOS. La fonction KOWO utilise le projet Supabase distinct kowo-web, ses tables PostgreSQL et un bucket privé. Le backend mobile Render ne reçoit aucun changement. Les messages sont expédiés via la boîte IONOS `contact@getkowo.com` (SMTP SSL/TLS, port 465). Aucun abonnement supplémentaire n’est prévu tant que le projet respecte ses quotas et que ce port est disponible. L’activation dépend d’un test de connexion et d’envoi réel depuis la fonction hébergée.

## 1. Accès nécessaires

- Dépôt GitHub qui publie `getkowo.com`, avec autorisation d’écriture et configuration GitHub Pages.
- Projet Supabase distinct kowo-web (pidgqmtpcapltqyogzvc), avec accès à l’éditeur SQL, Storage, Edge Functions, Secrets et Cron/Vault. Ne créer aucun nouveau projet payant ni modifier le projet mobile.
- Boîte IONOS `contact@getkowo.com`. Le propriétaire saisit le mot de passe SMTP directement dans les secrets Supabase et vérifie la réception des tests. Aucune clé secrète dans le code ou le dépôt GitHub.
- Des accords définitifs PDF pré-signés par le représentant habilité de la partie divulgatrice, FR et EN pour chaque dossier. Sélectionner l’entité juridique contractante (YandaTech, KOWO SARL ou les deux si nécessaire), sans modifier l’identité de l’éditeur du site. Utiliser des PDF statiques sans scripts, formulaires interactifs ni contenus actifs.
- Les trois dossiers définitifs prévus pour la publication contrôlée.

## 2. Déploiement Supabase

Avant toute migration, consulter la région, les quotas et l’état du projet. Si possible, effectuer la recette avec documents fictifs dans un environnement existant de test. Vérifier l’absence des objets `kowo_nda_*` et du bucket `kowo-nda-private` avant la première application. La migration crée des objets distincts ; les politiques restrictives sont ciblées sur le nouveau bucket uniquement.

Appliquer `migrations/20261229000100_kowo_nda.sql` via l’éditeur SQL (une seule fois, en transaction) ou le CLI après inspection des migrations existantes. Dans un dépôt Supabase déjà existant, ajouter cette migration et la fonction au dépôt existant et fusionner la section de configuration, en conservant toutes les autres migrations/fonctions.

Dans Storage > kowo-nda-private, conserver le bucket privé. Organiser les PDF validés dont le nom est l’empreinte SHA-256 exacte minuscule de leur contenu, sans extension :

| Chemin | Fichier |
|---|---|
| `agreements/fr/<sha256>` | NDA FR pré-signée (une ou plusieurs versions) |
| `agreements/en/<sha256>` | NDA EN pré-signée (une ou plusieurs versions) |
| `resources/compliance-pack/<sha256>` | Dossier conformité PDF |
| `resources/payment-infrastructure/<sha256>` | Dossier infrastructure PDF |
| `resources/partnership-brief/<sha256>` | Dossier partenariat PDF |

Le dépôt public ne contient aucun de ces fichiers. Conserver les versions déjà référencées dans des demandes ou des accords signés. Pour préparer les noms et la valeur JSON du secret manifeste, utiliser `python3 supabase/prepare-inputs.py` avec les options `--<resource>-nda-fr`, `--<resource>-nda-en`, `--<resource>` pour chaque identifiant de dossier (voir `--help`), et `--output /chemin/prive/kowo-nda-inputs`. Il produit les copies organisées dans un dossier privé hors du code de publication et imprime le manifeste contenant les empreintes des documents.

Dans Edge Functions > Secrets, définir :

| Nom | Valeur |
|---|---|
| `KOWO_NDA_ENABLED` | `false` pendant la configuration |
| `KOWO_NDA_SECRET` | 32 octets aléatoires ou plus, ex. `openssl rand -hex 32` |
| `KOWO_NDA_JOB_SECRET` | Deuxième secret aléatoire distinct, généré de la même façon |
| `KOWO_NDA_SMTP_PASSWORD` | Mot de passe SMTP de la boîte IONOS, saisi directement |
| `KOWO_NDA_MANIFEST` | JSON produit par le script de préparation |

Les variables `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont fournies par Supabase à ses fonctions hébergées. Déployer la fonction `kowo-nda` depuis la racine du dossier, après connexion au projet voulu, avec `supabase functions deploy kowo-nda --project-ref VOTRE_REF --no-verify-jwt`. La fonction vérifie ses propres jetons et l’origine navigateur ; seules les opérations publiques prévues sont exposées. Ne désactiver la vérification JWT d’aucune autre fonction. Les tables et la fonction SQL sont inaccessibles aux rôles `anon`/`authenticated`. L’accès aux fichiers est vérifié avant chacun des téléchargements.

## 3. Test IONOS et reprise des notifications

IONOS indique `smtp.ionos.fr:465` en SSL/TLS. Render gratuit bloque 25, 465 et 587 ; Supabase documente le blocage des ports 25 et 587. Vérifier réellement le port 465 sur le projet KOWO avant activation. La fonction ne lance aucun service annexe.

Depuis un terminal autorisé, définir localement les variables `KOWO_NDA_ENDPOINT` et `KOWO_NDA_JOB_SECRET` (ne pas les enregistrer dans un historique ou un dépôt), puis exécuter :

```bash
python3 supabase/mail-test.py
```

Le test demande une seule notification à `contact@getkowo.com`. Vérifier le message « KOWO — test technique NDA » dans la boîte de réception et les indésirables. En cas d’échec, consulter les journaux de la fonction et vérifier la configuration SMTP auprès d’IONOS. Maintenir le parcours désactivé tant que l’envoi n’est pas confirmé.

Les notifications sont mises en file dans la même transaction que l’action, avec une clé unique par demande et type d’e-mail. Pour la reprise des erreurs temporaires, activer Cron et pg_net dans Supabase. Dans Vault, créer deux secrets `kowo_nda_endpoint` (URL HTTPS exacte de la fonction) et `kowo_nda_job_secret` (même secret que dans Edge Functions), puis exécuter `supabase/cron.sql`. Les tentatives incertaines passent en revue manuelle pour limiter les doubles envois. Le tableau `kowo_nda_outbox` présente les états. `sent` signifie accepté par SMTP ; vérifier la réception dans la boîte. Ne relancer un message en `review` qu’après avoir contrôlé sa réception, les éléments d’envoi et sa validité. Pour une approbation dont l’accès a expiré, reprendre la demande plutôt que réutiliser le lien.

## 4. Publication du site

Définir l’URL publique de la fonction `https://VOTRE_REF.supabase.co/functions/v1/kowo-nda` dans `assets/nda-config.js` ou dans la variable de dépôt GitHub `KOWO_NDA_ENDPOINT` (le workflow la transmet à la compilation). Seule cette URL est publique. Publier la version avec le workflow GitHub Pages existant, après avoir supprimé les anciens documents privés de la branche et vérifié leur absence du déploiement. Aucun changement de DNS n’est nécessaire. Le site affiche le contact par e-mail si la fonction n’est pas disponible ou désactivée. Le favicon est fourni en ICO, PNG et Apple Touch.

## 5. Recette et activation

1. Vérifier l’icône, les pages FR/EN, le parcours d’invitation et l’accès libre au pitch et au Brand Book. Contrôler que les anciennes URL privées ne répondent plus et examiner l’historique public éventuel du dépôt.
2. Pour la recette, renseigner des fichiers fictifs et une adresse e-mail de test contrôlée. Passer `KOWO_NDA_ENABLED=true` après le test SMTP. Lancer une demande de conformité. Vérifier le code OTP et un code erroné, puis lire et signer la NDA.
3. Le demandeur reste en attente, sans lien vers le dossier. Vérifier la notification « NDA signée / demande à valider » dans `contact@getkowo.com`. L’ouverture du lien de revue ne valide rien. Le détenteur de ce lien privé peut examiner les informations et confirmer sa décision ; ne pas le transférer à un tiers.
4. Valider explicitement. Vérifier l’e-mail au demandeur, puis ouvrir le lien reçu dans une navigation privée. Le lien donne accès uniquement au dossier approuvé et à la copie de l’accord avec sa trace. Son accès expire 24 heures après validation. La répétition d’une signature ou d’une décision ne crée pas de deuxième notification.
5. Tester une seconde demande refusée et vérifier l’absence de lien de téléchargement. Vérifier les envois dans l’outbox et la réception effective des messages. Tester l’expiration avec une demande de test en modifiant uniquement sa date d’expiration dans la base.
6. Remplacer le manifeste par les empreintes des fichiers définitifs. Faire une revue de la protection du bucket et confirmer la durée de conservation des données et de la preuve. L’accord utilise une signature électronique simple avec vérification d’adresse et trace horodatée. La copie PDF conserve les octets exacts de l’original en pièce jointe et la trace JSON ; l’original et les enregistrements conservés côté serveur constituent la référence. Un lien de revue expire après 30 jours. L’archive reste disponible aux administrateurs de la base selon les règles de conservation validées.

Pour suspendre les nouvelles opérations, remettre `KOWO_NDA_ENABLED=false`. La tâche Cron peut toujours traiter les confirmations déjà enregistrées.

## Contrôles locaux

`node --test supabase/functions/kowo-nda/core.test.mjs` simule les services persistants, le SMTP et les téléchargements. Exécuter également `bash build-public.sh` dans un dossier de sortie vide. Le test local de l’adaptateur ne remplace pas l’exécution réelle de la migration, de l’Edge Function et de la messagerie sur Supabase.

Sources : [Supabase — limites Edge Functions](https://supabase.com/docs/guides/functions/limits), [IONOS — paramètres messagerie](https://www.ionos.fr/assistance/email/sujets-generaux/messagerie-ionos-donnees-de-serveur-pour-imap-pop3-et-smtp/), [Render — plan gratuit](https://render.com/docs/free), [Supabase — planification](https://supabase.com/docs/guides/functions/schedule-functions).
