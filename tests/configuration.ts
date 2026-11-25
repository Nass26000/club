// Charge `.env.local` pour les tests qui parlent au projet Supabase « dev » (D14).
// Les tests de permissions (tests/rls) se mettent en attente tant que les deux
// clés ne sont pas renseignées : `npm run verify` reste vert avant ce moment-là.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
