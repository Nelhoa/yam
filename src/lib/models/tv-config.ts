/**
 * Projet Supabase utilisé uniquement comme relais Realtime (broadcast) pour l'affichage TV.
 * Aucune table : les canaux n'existent que le temps d'une diffusion.
 * La clé « publishable » / anon est publique par nature (elle est envoyée au navigateur).
 */
export const TV_REALTIME_URL = 'https://pryblxisvpcpqompdwvj.supabase.co';
// Projet « planhead » (clé legacy anon). À mettre à jour si la clé tourne.
export const TV_REALTIME_KEY =
	'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InByeWJseGlzdnBjcHFvbXBkd3ZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NzY5ODg5ODYsImV4cCI6MTk5MjU2NDk4Nn0.uCO75h9IRIcW7ioAe_2Pfo3-amyJyXV-WdxV6QuVBcU';
