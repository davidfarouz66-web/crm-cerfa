# Démonstration locale de Trouma Pro

Sur le Mac de démonstration, lancer « Démo Trouma Pro.command » depuis le dossier crm-cerfa. La page http://127.0.0.1:3468/ regroupe les accès fictifs et la boîte de réception de test. L’application écoute sur http://localhost:3467. Le lanceur dépend de la base PostgreSQL isolée et des utilitaires locaux du dossier tmp/showcase, exclus de Git. Les PDF sont des spécimens.

## Parcours

- Dans Campagnes, ouvrir une collecte puis choisir Présentation, Ambassadeurs, Invités, Plan de table ou Promesses. Les montants se configurent à raison d’une ligne par montant, par exemple `36=Un panier`. Une URL courte suit la forme `/c/paniers`.
- Chaque ambassadeur reçoit un lien personnel à copier. Les dons confirmés par Stripe ou GoCardless via ce lien alimentent son compteur. Les promesses ne sont pas incluses. Le rapprochement des promesses avec les paiements reste manuel.
- Les invités répondent par lien nominatif. Un billet gratuit imprimable est disponible après confirmation. Chaque table propose dix places. Les organisateurs pointent les arrivées.
- Dans Liens de paiement, utiliser Personnaliser la page. Les dons mensuels restent distincts des versements fractionnés.
- Dans Mes CERFA, demander un code avec l’adresse de démonstration. Sur la page de démo, lire le code puis le saisir dans l’espace donateur. Les reçus actifs rattachés à la même adresse dans les différentes associations sont réunis par année du don. Le téléchargement groupé conserve les PDF individuels dans un ZIP. Une boîte partagée donne accès aux reçus associés à cette adresse.

## Avant toute mise en ligne

Appliquer la migration 20261223110000_collectes_espace et générer le client Prisma. Vérifier la configuration de la messagerie, du stockage privé, de NEXTAUTH_SECRET et des paiements en environnement de test. Les codes expirent après dix minutes ou cinq erreurs, la session après trente minutes. Les rappels par mail sont facultatifs par campagne. Le traitement /api/rappels utilise CRON_SECRET et la planification Vercel à 09 h UTC. Il traite au plus 100 promesses par exécution. La démonstration ne lance pas de planificateur. Les invitations, pages de paiement, e-mails et documents réels ne font pas partie des essais locaux.
