/**
 * @file
 * Keeps the link on an embedded media item wherever the link sits.
 *
 * Drupal's own linked-media support only recognises one shape:
 *   <a href="…"><drupal-media></drupal-media></a>
 * standing alone, with the media as the link's direct child. CKEditor 4 was
 * far more liberal, and the content shows it. Hundreds of linked images are
 * written as
 *   <p><a href="…"><drupal-media></drupal-media></a> some text</p>
 *   <h5><a href="…"><strong><drupal-media></drupal-media></strong></a></h5>
 * and so on. CKEditor 5 lifts the media out of the paragraph (media is a
 * block of its own now) and, in doing so, forgets the link it was inside:
 * the image comes back from the first save unlinked.
 *
 * This remembers it. Whenever a media item is read in, it looks up the tree
 * for the link it was inside and puts that link (and its "open in new
 * window" and button-style options) on the media item itself, which is how
 * CKEditor 5 models a linked media item. It runs after Drupal's converters
 * and only fills in what they left empty.
 *
 * A second case loses more than the link. When a link holds a media item
 * AND something else,
 *   <a href="…">Read the story<drupal-media></drupal-media></a>
 *   <a href="…"><drupal-media></drupal-media><drupal-media></drupal-media></a>
 * Drupal's converter takes the first media item and discards the rest of
 * the link's content: the label, or the second image, is gone after one
 * save. For those links this steps in ahead of it and converts everything
 * inside, so the text stays a link and every media item stays linked.
 */
((CKEditor5) => {
  class LinkedMediaAnywhere extends CKEditor5.core.Plugin {
    static get pluginName() {
      return 'OsuCasLinkedMediaAnywhere';
    }

    init() {
      const { editor } = this;

      // A link with a media item plus other content: convert all of it.
      editor.conversion.for('upcast').add((dispatcher) => {
        dispatcher.on(
          'element:a',
          (evt, data, conversionApi) => {
            const viewLink = data.viewItem;
            if (!viewLink.hasAttribute('href')) {
              return;
            }
            const children = Array.from(viewLink.getChildren());
            const media = children.filter((child) => child.is('element', 'drupal-media'));
            if (!media.length) {
              return;
            }
            const rest = children.filter(
              (child) => !child.is('element', 'drupal-media') && !(child.is('$text') && !child.data.trim()),
            );
            // One media item and nothing else is the shape Drupal handles.
            if (media.length === 1 && !rest.length) {
              return;
            }

            const { consumable, writer, schema } = conversionApi;
            if (!consumable.consume(viewLink, { name: true, attributes: ['href'] })) {
              return;
            }

            // Claim the decorators this link carries before Drupal's media
            // converter can: it assumes a single media item sits right
            // behind the cursor, which is not true here.
            const decorators = [];
            const linkCommand = editor.commands.get('link');
            if (linkCommand && linkCommand.manualDecorators) {
              for (const decorator of linkCommand.manualDecorators) {
                const match = new CKEditor5.engine.Matcher(decorator._createPattern()).match(viewLink);
                if (match && consumable.consume(viewLink, match.match)) {
                  decorators.push(decorator.id);
                }
              }
            }

            const href = viewLink.getAttribute('href');
            const result = conversionApi.convertChildren(viewLink, data.modelCursor);

            // Text keeps the link the ordinary way; media items picked
            // theirs up from the converter below as they were read. The
            // stretches of text are noted as ranges first: setting an
            // attribute splits and merges text nodes, so a node taken from
            // the walk is not safe to touch twice.
            const ranges = [];
            for (const item of result.modelRange.getItems()) {
              if (item.is('element', 'drupalMedia') || !schema.checkAttribute(item, 'linkHref')) {
                continue;
              }
              if (item.is('$textProxy') || item.is('$text')) {
                ranges.push(
                  writer.createRange(
                    writer.createPositionAt(item.parent, item.startOffset),
                    writer.createPositionAt(item.parent, item.endOffset),
                  ),
                );
              }
              else {
                ranges.push(writer.createRangeOn(item));
              }
            }
            ranges.forEach((range) => {
              writer.setAttribute('linkHref', href, range);
              decorators.forEach((id) => writer.setAttribute(id, true, range));
            });

            data.modelRange = result.modelRange;
            data.modelCursor = result.modelCursor;
          },
          { priority: 'highest' },
        );
      });

      // A media item anywhere inside a link: put the link on the media item.
      editor.conversion.for('upcast').add((dispatcher) => {
        dispatcher.on(
          'element:drupal-media',
          (evt, data, conversionApi) => {
            const viewLink = data.viewItem.findAncestor('a');
            if (!viewLink || !viewLink.hasAttribute('href')) {
              return;
            }

            // The media item this view element was just converted to.
            const range = data.modelRange;
            if (!range) {
              return;
            }
            let media = null;
            for (const item of range.getItems()) {
              if (item.is('element', 'drupalMedia')) {
                media = item;
                break;
              }
            }
            if (!media || !editor.model.schema.checkAttribute(media, 'linkHref')) {
              return;
            }

            const { writer } = conversionApi;
            if (!media.hasAttribute('linkHref')) {
              writer.setAttribute('linkHref', viewLink.getAttribute('href'), media);
            }

            // "Open in new window" and the link styles are decorators: each
            // is a set of attributes/classes the link must carry.
            const linkCommand = editor.commands.get('link');
            if (!linkCommand || !linkCommand.manualDecorators) {
              return;
            }
            for (const decorator of linkCommand.manualDecorators) {
              if (media.hasAttribute(decorator.id)) {
                continue;
              }
              const matcher = new CKEditor5.engine.Matcher(decorator._createPattern());
              if (matcher.match(viewLink)) {
                writer.setAttribute(decorator.id, true, media);
              }
            }
          },
          { priority: 'low' },
        );
      });
    }
  }

  CKEditor5.osuCasMultisiteEditor = CKEditor5.osuCasMultisiteEditor || {};
  CKEditor5.osuCasMultisiteEditor.LinkedMediaAnywhere = LinkedMediaAnywhere;
})(CKEditor5);
