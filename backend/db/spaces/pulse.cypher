// name: pulse_totals
// scope: space
RETURN COUNT { MATCH (a:Article {space_id: $space_id}) } AS articles,
       COUNT { MATCH (e:Entity {space_id: $space_id}) } AS entities,
       COUNT { MATCH (n:Analysis {space_id: $space_id}) } AS analyses,
       COUNT { MATCH (a:Article {space_id: $space_id}) WHERE a.created_at >= $since }
         AS new_articles,
       COUNT { MATCH (e:Entity {space_id: $space_id}) WHERE e.created_at >= $since }
         AS new_entities,
       COUNT { MATCH (n:Analysis {space_id: $space_id}) WHERE n.updated_at >= $since }
         AS edited_analyses

// name: pulse_activity
// scope: space
CALL () {
  MATCH (a:Article {space_id: $space_id}) WHERE a.created_at >= $start
  RETURN date(a.created_at) AS day, 'articles' AS kind
  UNION ALL
  MATCH (n:Analysis {space_id: $space_id}) WHERE n.updated_at >= $start
  RETURN date(n.updated_at) AS day, 'analyses' AS kind
  UNION ALL
  MATCH (e:Entity {space_id: $space_id}) WHERE e.created_at >= $start
  RETURN date(e.created_at) AS day, 'entities' AS kind
}
RETURN day, kind, count(*) AS count
ORDER BY day
