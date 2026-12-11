<?php

declare(strict_types=1);

namespace Drupal\osu_cas_multisite_editor\Plugin\CKEditor5Plugin;

use Drupal\ckeditor5\Plugin\CKEditor5PluginDefault;
use Drupal\editor\EditorInterface;

/**
 * Tells the icon picker where its list of icons is.
 *
 * The list is a JSON file in this module, fetched the first time an editor
 * opens the picker. Its address depends on where the module is installed, so
 * it cannot be written into the plugin definition.
 */
class IconPicker extends CKEditor5PluginDefault {

  /**
   * {@inheritdoc}
   */
  public function getDynamicPluginConfig(array $static_plugin_config, EditorInterface $editor): array {
    $path = \Drupal::service('extension.list.module')->getPath('osu_cas_multisite_editor');
    $static_plugin_config['osuCasIconPicker']['dataUrl'] = \Drupal::service('file_url_generator')
      ->generateString($path . '/js/ckeditor5/icon-picker-data.json');
    return $static_plugin_config;
  }

}
