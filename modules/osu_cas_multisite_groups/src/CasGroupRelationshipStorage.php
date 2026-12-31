<?php

namespace Drupal\osu_cas_multisite_groups;

use Drupal\Core\Entity\EntityInterface;
use Drupal\group\Entity\Storage\GroupRelationshipStorage;

/**
 * Returns an entity's group relationships in the order editors gave them.
 *
 * Group has no notion of order among the groups an entity is placed in:
 * loadByEntity() returns relationships as the database finds them, which is
 * by relationship id, i.e. the order the entity happened to be added. Every
 * "first group" reader on the site (header branding, breadcrumb, group path
 * in aliases, the Groups widget on the node form) takes the first one
 * returned, so the first group is the primary group.
 *
 * The cas_weight base field holds the order chosen on the node form (see
 * _osu_cas_multisite_groups_store_group_order()). Relationships are sorted by
 * it here, in the one place all of those readers go through. A relationship
 * with no weight sorts after the weighted ones, by id, so content that was
 * never reordered keeps the order it has always had.
 */
class CasGroupRelationshipStorage extends GroupRelationshipStorage {

  /**
   * {@inheritdoc}
   */
  public function loadByEntity(EntityInterface $entity, $plugin_id = NULL) {
    $relationships = parent::loadByEntity($entity, $plugin_id);
    if (count($relationships) < 2) {
      return $relationships;
    }
    $weights = [];
    foreach ($relationships as $id => $relationship) {
      $weight = $relationship->hasField('cas_weight') ? $relationship->get('cas_weight')->value : NULL;
      $weights[$id] = $weight === NULL ? PHP_INT_MAX : (int) $weight;
    }
    uksort($relationships, fn($a, $b) => [$weights[$a], (int) $a] <=> [$weights[$b], (int) $b]);
    return $relationships;
  }

}
