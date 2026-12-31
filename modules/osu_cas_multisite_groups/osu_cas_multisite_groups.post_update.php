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

/**
 * Gives back the relationship field permissions lost in the Group 3 upgrade.
 *
 * Group 3 renames the group_content entity type to group_relationship, and
 * with it the Field UI permissions "administer group_content display",
 * "... fields" and "... form display". Core drops the old names from every
 * role that held them, because they no longer exist, and grants nothing in
 * their place. Architect and DX Administrator held all three; this grants
 * them the renamed permissions.
 *
 * Does nothing on Group 2, on a site without those roles, and when run again.
 */
function osu_cas_multisite_groups_post_update_relationship_field_permissions_after_group_3(): string {
  if (!\Drupal::entityTypeManager()->hasDefinition('group_relationship')) {
    return (string) t('Group 2 is installed; nothing to grant.');
  }

  $wanted = [
    'administer group_relationship display',
    'administer group_relationship fields',
    'administer group_relationship form display',
  ];
  $available = array_keys(\Drupal::service('user.permissions')->getPermissions());
  $wanted = array_intersect($wanted, $available);

  $granted = [];
  $roles = \Drupal::entityTypeManager()->getStorage('user_role')->loadMultiple(['architect', 'dx_administrator']);
  foreach ($roles as $role) {
    $missing = array_filter($wanted, static fn (string $permission): bool => !$role->hasPermission($permission));
    if (!$missing || $role->isAdmin()) {
      continue;
    }
    foreach ($missing as $permission) {
      $role->grantPermission($permission);
    }
    $role->save();
    $granted[] = $role->label();
  }

  return $granted
    ? (string) t('Granted the relationship field permissions to: @roles.', ['@roles' => implode(', ', $granted)])
    : (string) t('No role needed the relationship field permissions.');
}
