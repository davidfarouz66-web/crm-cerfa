# Stripe dans Trouma Pro

## État de cette livraison

Connexion autonome, sans commission. La mise en production nécessite la configuration Connect de la plateforme et la migration ci-dessous. Aucun compte Stripe réel n'a été raccordé et aucun paiement réel n'a été exécuté pendant le développement.

## Parcours association

Dans **Liens de paiement** ou **Paramètres → Paiements**, le responsable clique sur **Se connecter à Stripe**, autorise l’accès sur Stripe, puis revient sur ses liens. La connexion active automatiquement le paiement par carte. Stripe doit autoriser les encaissements et les virements. Son compte reçoit directement les paiements créés par le CRM. Stripe effectue ensuite les virements vers le compte bancaire de l'association selon ses règles et son calendrier.

Le flux OAuth répond au besoin de raccorder un compte Stripe existant. Stripe ne recommande pas OAuth comme parcours général pour une nouvelle plateforme ; il reste documenté pour ce cas d'accès à des comptes existants. Il doit être activé et disponible pour le compte plateforme. Un compte contrôlé par une autre plateforme peut nécessiter un compte Stripe distinct. Ce parcours ne garantit pas la réutilisation de n'importe quel compte existant.

Seuls les comptes Standard dont `controller.losses.payments` vaut `stripe` sont acceptés. Les paiements sont créés avec `Stripe-Account`, sans destination charge, transfert ni `application_fee_amount`. Les responsabilités et tarifs du compte plateforme doivent être validés dans Stripe avant lancement commercial.

## Configuration de la plateforme (une fois)

Dans l'environnement serveur de **la production qui sert www.trouma-pro.fr**, configurer :

- `STRIPE_CONNECT_SECRET_KEY` : clé secrète du compte plateforme, jamais une clé publique `NEXT_PUBLIC_*`.
- `STRIPE_CONNECT_CLIENT_ID` : identifiant OAuth `ca_...` du même environnement Stripe.
- `STRIPE_CONNECT_MODE` : `test` ou `live`, explicitement.
- `STRIPE_CONNECT_WEBHOOK_SECRET` : secret de signature du webhook Connect, distinct du webhook historique.
- `STRIPE_CONNECT_BASE_URL` : facultatif ; défaut `https://www.trouma-pro.fr`. Pour un environnement de test isolé, utiliser son origine HTTPS ou localhost avec le mode `test`.

Dans Stripe Connect, activer OAuth et déclarer exactement :

`https://www.trouma-pro.fr/api/stripe/callback`

Créer une destination d'événements pour les **comptes connectés**, au format snapshot, vers :

`https://www.trouma-pro.fr/api/webhooks/stripe-connect`

Version d'API compatible avec le SDK installé : `2026-06-24.dahlia`. Les factures récurrentes utilisent `parent.subscription_details`.

Événements :

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `invoice.payment_succeeded`
- `invoice.payment_failed`
- `charge.refunded`
- `account.updated`
- `account.application.deauthorized`

Utiliser un environnement de test et une base séparés de la production. Ne pas convertir les connexions test en connexions live dans une même base sans migration préparée.

## Base et déploiement

Migration ajoutée : `20261129120000_add_stripe_connect` (tables StripeConnection et StripeOAuthState, RLS activée).

Les migrations doivent être appliquées avant de servir le nouveau code. Le script `npm run build` existant applique les migrations lorsqu'une URL de base est présente. Pour vérifier uniquement la compilation, utiliser `npx next build` (ou `npx next build --webpack`).

Ne pas déployer vers le projet Vercel local sans vérifier qu'il sert bien le domaine Trouma Pro : les notes historiques signalent un doublon de projet.

## Garanties et limites

- Responsable actif vérifié en base ; les sessions suspendues, membres et consultations d'un autre espace ne peuvent pas connecter Stripe.
- Protection Origin sur le démarrage POST ; état aléatoire lié au responsable, à l'association et au navigateur, valable dix minutes, consommé une seule fois en base.
- Un compte Stripe ne peut appartenir qu'à une association en base (contrainte unique).
- Le remplacement d'un compte déjà connecté est refusé ; les abonnements et l'historique nécessitent une migration explicite.
- Si une clé manuelle existe déjà, elle doit correspondre au même compte Stripe avant le raccordement Connect.
- Aucun jeton OAuth de l'association n'est stocké : le compte est identifié par son ID, les appels utilisent la clé plateforme côté serveur.
- L'état réel du compte est revérifié avant chaque Checkout. Une révocation ne provoque jamais de retour automatique vers une ancienne clé.
- Webhooks vérifiés par signature, environnement et compte connecté. Le montant provient du paiement Stripe ; le lien ou la campagne doit appartenir à l'association vérifiée.
- Les nouvelles échéances mensuelles sont enregistrées via `invoice.payment_succeeded`, avec l'ID de facture comme référence stable. La première échéance est traitée par Checkout.
- Les identifiants de paiement et de session déjà uniques en base servent à éviter les doubles dons lors des relivraisons.
- Révocation depuis le Dashboard Stripe : bloque les nouveaux Checkouts, ne résilie pas les abonnements existants. Leur gestion reste dans Stripe.
- Remboursements, contestations et annulation/correction des reçus fiscaux ne sont pas automatisés par cette évolution. Ils doivent être traités dans Stripe et dans le suivi comptable/fiscal.
- Aucun prélèvement de commission ni abonnement Trouma Pro n'est activé. Une commission future devra être explicitement définie, acceptée par l'association et ajoutée aux paiements créés par le CRM. Elle ne s'appliquerait pas automatiquement à toute l'activité Stripe de l'association.

## Validation avant lancement

Tests locaux : `node --test tests/unit/stripe-connect.test.cjs`, TypeScript et ESLint sur les fichiers modifiés.

Recette Stripe en sandbox avant toute association réelle :

1. Raccorder deux comptes d'associations de test et vérifier que chacun reçoit ses propres dons.
2. Vérifier refus, expiration, rejeu du callback et double rattachement du même compte.
3. Vérifier un don de campagne, un don libre et un abonnement (première échéance + échéance suivante).
4. Relivrer un webhook ; vérifier un seul don et un seul reçu attendu.
5. Vérifier qu'une session impayée ne crée pas de don et qu'un événement attribué à une autre association est rejeté.
6. Révoquer dans Stripe et vérifier que les nouveaux paiements sont bloqués ; réautoriser le même compte.
7. Vérifier le fonctionnement d'une association historique utilisant ses clés manuelles.

## Configuration historique par clés

Elle est conservée sous « Configuration manuelle existante » pour les associations non raccordées à Connect. Les secrets sont chiffrés dans les réglages et ne sont pas renvoyés au navigateur.

Renseigner la clé publique, la clé secrète et le secret webhook de l'association. Endpoint historique :

`https://www.trouma-pro.fr/api/webhooks/stripe`

Événements de paiement comme ci-dessus, sans les événements Connect de gestion de compte. Le webhook historique continue à traiter les paiements en cours après le passage à Connect ; conserver sa configuration tant que des événements historiques sont attendus.

## Références

- https://docs.stripe.com/connect/oauth-standard-accounts
- https://docs.stripe.com/connect/oauth-reference
- https://docs.stripe.com/connect/direct-charges
- https://docs.stripe.com/connect/risk-management
- https://stripe.com/fr/connect/pricing
