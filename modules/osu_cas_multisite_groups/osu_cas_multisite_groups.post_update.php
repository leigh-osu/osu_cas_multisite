<?php

/**
 * @file
 * Post update functions for OSU CAS Multisite Groups.
 */

/**
 * Restores our own names in views after the Group 2 to Group 3 upgrade.
 *
 * group_update_10302() replaces every occurrence of "group_content" in every
 * view with "group_relationship", on the assumption that the string can only
 * mean Group's old entity type. Three names of ours contain it and are not
 * Group's to rename: the group_content_author role, the
 * field_group_content_types field on groups, and the group_content_listing
 * view, whose internal id stopped matching its config name so that it no
 * longer loaded. This puts those three back in every view and leaves the
 * rest of Group's rewrite alone.
 *
 * Does nothing on Group 2, and nothing when run again. Post updates run after
 * every hook_update_N(), so in a deployment that brings Group 3 this follows
 * Group's rewrite.
 */
function osu_cas_multisite_groups_post_update_restore_names_after_group_3(): string {
  if (!\Drupal::entityTypeManager()->hasDefinition('group_relationship')) {
    return (string) t('Group 2 is installed; nothing to restore.');
  }

  $names = [
    'group_relationship_author' => 'group_content_author',
    'field_group_relationship_types' => 'field_group_content_types',
    'group_relationship_listing' => 'group_content_listing',
  ];
  $restore = static function (array $data) use (&$restore, $names): array {
    $out = [];
    foreach ($data as $key => $value) {
      $key = is_string($key) ? strtr($key, $names) : $key;
      if (is_string($value)) {
        $value = strtr($value, $names);
      }
      elseif (is_array($value)) {
        $value = $restore($value);
      }
      $out[$key] = $value;
    }
    return $out;
  };

  $config_factory = \Drupal::configFactory();
  $repaired = [];
  foreach ($config_factory->listAll('views.view.') as $name) {
    $view = $config_factory->getEditable($name);
    $data = $view->getRawData();
    $fixed = $restore($data);
    if ($fixed !== $data) {
      $view->setData($fixed)->save(TRUE);
      $repaired[] = substr($name, strlen('views.view.'));
    }
  }

  return $repaired
    ? (string) t('Restored names in @count views: @views.', ['@count' => count($repaired), '@views' => implode(', ', $repaired)])
    : (string) t('No views needed restoring.');
}
