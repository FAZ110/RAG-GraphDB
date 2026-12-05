// name: list_analyses
// scope: space
MATCH (a:Analysis {space_id: $space_id})
RETURN a.id AS id,
       a.space_id AS space_id,
       a.name AS name,
       a.created_at AS created_at,
       a.updated_at AS updated_at,
       [(a)-[i:INCLUDES]->(e:Entity|LocalEntity) | coalesce(i.label, e.label)] AS labels
// Ones never placed by hand (new ones) come first, newest on top, then the arranged ones.
ORDER BY a.position IS NOT NULL, a.position, a.updated_at DESC

// name: list_all_analyses
// scope: owner
MATCH (s:Space {owner_id: $owner_id})
MATCH (a:Analysis {space_id: s.id})
RETURN a.id AS id,
       a.space_id AS space_id,
       s.name AS space_name,
       a.name AS name,
       a.created_at AS created_at,
       a.updated_at AS updated_at,
       [(a)-[i:INCLUDES]->(e:Entity|LocalEntity) | coalesce(i.label, e.label)] AS labels
ORDER BY a.position IS NOT NULL, a.position, a.updated_at DESC
LIMIT $limit

// name: analysis
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
RETURN a.id AS id,
       a.space_id AS space_id,
       a.name AS name,
       a.created_at AS created_at,
       a.updated_at AS updated_at,
       a.revision AS revision,
       a.viewport_x AS viewport_x,
       a.viewport_y AS viewport_y,
       a.viewport_zoom AS viewport_zoom,
       [(a)-[i:INCLUDES]->(e:Entity|LocalEntity) | coalesce(i.label, e.label)] AS labels,
       [(a)-[:CITES]->(ar:Article) | ar.id] AS article_ids,
       coalesce(a.hidden_edges, []) AS hidden_edges

// name: analysis_entities
// scope: space
MATCH (:Analysis {space_id: $space_id, id: $analysis_id})-[i:INCLUDES]->(n:Entity)
RETURN n.id AS id,
       n.label AS label,
       properties(n) AS props,
       COUNT { (n)--(:Entity) } AS degree,
       i.x AS x,
       i.y AS y,
       properties(i) AS link

// name: analysis_local_entities
// scope: space
MATCH (:Analysis {space_id: $space_id, id: $analysis_id})-[i:INCLUDES]->(n:LocalEntity)
RETURN n.id AS id, n.label AS label, properties(n) AS props, 0 AS degree, i.x AS x, i.y AS y

// name: analysis_local_edges
// scope: space
MATCH (e:LocalEdge {space_id: $space_id, analysis_id: $analysis_id})
RETURN e.id AS edge_id, e.source AS edge_source, e.target AS edge_target, e.type AS edge_type

// name: analysis_edges
// scope: space
// Traversed from the analysis, so a canvas of hundreds needs no list lookups.
MATCH (an:Analysis {space_id: $space_id, id: $analysis_id})-[:INCLUDES]->(a:Entity)-[r]->(b:Entity)
WHERE (an)-[:INCLUDES]->(b)
RETURN elementId(r) AS edge_id, a.id AS edge_source, b.id AS edge_target, type(r) AS edge_type

// name: create_analysis
// scope: space
CREATE (:Analysis {
  id: $analysis_id,
  space_id: $space_id,
  name: $name,
  created_at: datetime(),
  updated_at: datetime(),
  revision: 0
})

// name: update_analysis
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
SET a += $changes, a.updated_at = datetime()
RETURN a.id AS id

// name: claim_revision
// scope: space
// Only the tab that saw the latest revision may save; another gets `current` false.
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
WITH a, a.revision = $revision AS current
SET a.revision = CASE WHEN current THEN a.revision + 1 ELSE a.revision END,
    a.updated_at = CASE WHEN current THEN datetime() ELSE a.updated_at END
RETURN current, a.revision AS revision, a.updated_at AS updated_at

// name: remove_entities
// scope: space
MATCH (:Analysis {space_id: $space_id, id: $analysis_id})-[i:INCLUDES]->(n:Entity)
WHERE n.id IN $ids
DELETE i

// name: remove_local_entities
// scope: space
// A local entity exists only on its canvas, so taking it off deletes it with its relations.
MATCH (n:LocalEntity {space_id: $space_id, analysis_id: $analysis_id})
WHERE n.id IN $ids
OPTIONAL MATCH (e:LocalEdge {space_id: $space_id, analysis_id: $analysis_id})
WHERE e.source = n.id OR e.target = n.id
DETACH DELETE n, e

// name: uncite_articles
// scope: space
MATCH (:Analysis {space_id: $space_id, id: $analysis_id})-[c:CITES]->(ar:Article)
WHERE ar.id IN $ids
DELETE c

// name: place_entities
// scope: space
// Adds or moves; entities deleted since the canvas was loaded are skipped.
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
UNWIND $entities AS placed
MATCH (n:Entity {space_id: $space_id, id: placed.id})
MERGE (a)-[i:INCLUDES]->(n)
SET i.x = placed.x, i.y = placed.y

// name: place_local_entities
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
UNWIND $entities AS placed
MERGE (n:LocalEntity {space_id: $space_id, analysis_id: $analysis_id, id: placed.id})
SET n += coalesce(placed.local, {})
MERGE (a)-[i:INCLUDES]->(n)
SET i.x = placed.x, i.y = placed.y

// name: override_entities
// scope: space
// The overrides sent replace those kept; a field overridden to null stays listed in `overridden`.
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
UNWIND $entities AS placed
MATCH (a)-[i:INCLUDES]->(:Entity {space_id: $space_id, id: placed.id})
REMOVE i.name, i.label, i.description, i.aliases
SET i += placed.overrides, i.overridden = keys(placed.overrides)

// name: add_local_edges
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
UNWIND $edges AS edge
MERGE (e:LocalEdge {space_id: $space_id, analysis_id: a.id, id: edge.id})
SET e.source = edge.source, e.target = edge.target, e.type = edge.type

// name: remove_local_edges
// scope: space
MATCH (e:LocalEdge {space_id: $space_id, analysis_id: $analysis_id})
WHERE e.id IN $ids
DELETE e

// name: hide_edges
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
WITH a, coalesce(a.hidden_edges, []) AS hidden
SET a.hidden_edges = [k IN hidden WHERE NOT k IN $unhide] + [k IN $hide WHERE NOT k IN hidden]

// name: delete_local_entities
// scope: space
MATCH (n:LocalEntity {space_id: $space_id, analysis_id: $analysis_id})
DETACH DELETE n

// name: delete_local_edges
// scope: space
MATCH (e:LocalEdge {space_id: $space_id, analysis_id: $analysis_id})
DELETE e

// name: cite_articles
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
UNWIND $article_ids AS article_id
MATCH (ar:Article {space_id: $space_id, id: article_id})
MERGE (a)-[:CITES]->(ar)

// name: reorder_analyses
// scope: owner
UNWIND range(0, size($analysis_ids) - 1) AS position
MATCH (a:Analysis {id: $analysis_ids[position]})
MATCH (:Space {id: a.space_id, owner_id: $owner_id})
SET a.position = position

// name: delete_analysis
// scope: space
MATCH (a:Analysis {space_id: $space_id, id: $analysis_id})
DETACH DELETE a
RETURN count(*) AS deleted
