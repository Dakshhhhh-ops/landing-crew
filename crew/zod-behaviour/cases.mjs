// Fixed inputs for PlayCanvas editor-mcp-server at 4da39f08, written from its source before any run on Zod 4.
// Each one is a real MCP tool call. `source` is the schema that decides the answer.
const ID = '123e4567-e89b-42d3-a456-426614174000';
const entity = 'src/tools/entity.ts';
const asset = 'src/tools/asset.ts';
const schemas = 'src/tools/schema';
const light = (props) => ({ id: ID, components: { light: props } });

export const cases = [
  // ids: z.string().uuid()
  { id: 'entity-id-valid', tool: 'get_entity', source: `${schemas}/common.ts:14`, args: { id: ID } },
  { id: 'entity-id-not-rfc', tool: 'get_entity', source: `${schemas}/common.ts:14`, args: { id: '11111111-2222-3333-4444-555555555555' } },
  { id: 'entity-id-word', tool: 'get_entity', source: `${schemas}/common.ts:14`, args: { id: 'root' } },
  { id: 'entity-id-missing', tool: 'get_entity', source: `${schemas}/common.ts:14`, args: {} },
  { id: 'entity-id-uppercase', tool: 'delete_entities', source: `${schemas}/common.ts:14`, args: { ids: [ID.toUpperCase()] } },
  // entities: lazy schema, passthrough, records, default
  { id: 'create-nested', tool: 'create_entities', source: `${schemas}/entity.ts:307`, args: { entities: [{ entity: { name: 'Car', children: [{ name: 'Wheel', position: [0, 1, 0], components: { camera: { fov: 60, custom: true } } }] } }] } },
  { id: 'create-nested-bad-child', tool: 'create_entities', source: `${schemas}/entity.ts:307`, args: { entities: [{ entity: { children: [{ position: [0, 1] }] } }] } },
  { id: 'create-none', tool: 'create_entities', source: `${entity}:24`, args: { entities: [] } },
  { id: 'sound-default-slot', tool: 'add_components', source: `${schemas}/entity.ts:247`, args: { id: ID, components: { sound: { volume: 0.5 } } } },
  { id: 'sound-own-slots', tool: 'add_components', source: `${schemas}/entity.ts:247`, args: { id: ID, components: { sound: { slots: { 2: { name: 'Horn', loop: true, extra: 1 } } } } } },
  { id: 'sound-bad-slot', tool: 'add_components', source: `${schemas}/entity.ts:247`, args: { id: ID, components: { sound: { slots: { 2: { volume: 3 } } } } } },
  { id: 'unknown-component', tool: 'add_components', source: `${schemas}/entity.ts:282`, args: { id: ID, components: { zone: { enabled: true, size: [1, 2, 3] } } } },
  { id: 'script-attributes', tool: 'add_components', source: `${schemas}/entity.ts:223`, args: { id: ID, components: { script: { scripts: { mover: { enabled: true, attributes: { speed: 3, target: null, path: [1, 2] } } } } } } },
  { id: 'light-colour-short', tool: 'add_components', source: `${schemas}/common.ts:3`, args: light({ color: [1, 1] }) },
  { id: 'light-too-bright', tool: 'add_components', source: `${schemas}/entity.ts:115`, args: light({ intensity: 33 }) },
  { id: 'light-bad-type', tool: 'add_components', source: `${schemas}/entity.ts:107`, args: light({ type: 'neon' }) },
  { id: 'light-bad-shadow-type', tool: 'add_components', source: `${schemas}/entity.ts:118`, args: light({ shadowType: 1 }) },
  { id: 'attach-script', tool: 'attach_script', source: `${entity}:320`, args: { id: ID, scriptName: 'mover', attributes: { speed: 3, nested: { a: [1] } } } },
  { id: 'attach-script-array', tool: 'attach_script', source: `${entity}:320`, args: { id: ID, scriptName: 'mover', attributes: [1, 2] } },
  { id: 'list-limit-text', tool: 'list_entities', source: `${entity}:158`, args: { limit: '5' } },
  { id: 'list-limit-high', tool: 'list_entities', source: `${entity}:158`, args: { limit: 501 } },
  // edits: union of strict objects, z.custom and z.any
  { id: 'edit-set', tool: 'modify_entities', source: `${entity}:11`, args: { edits: [{ id: ID, path: 'position', value: [0, 1, 0] }] } },
  { id: 'edit-set-no-value', tool: 'modify_entities', source: `${entity}:15`, args: { edits: [{ id: ID, path: 'position' }] } },
  { id: 'edit-unset-with-value', tool: 'modify_entities', source: `${entity}:16`, args: { edits: [{ id: ID, path: 'components.light', op: 'unset', value: 1 }] } },
  { id: 'asset-set-no-value', tool: 'modify_assets', source: `${asset}:60`, args: { edits: [{ id: 7, path: 'data.opacity' }] } },
  { id: 'asset-insert-no-value', tool: 'modify_assets', source: `${asset}:66`, args: { edits: [{ id: 7, path: 'data.layers', op: 'insert' }] } },
  { id: 'asset-remove-no-index', tool: 'modify_assets', source: `${asset}:73`, args: { edits: [{ id: 7, path: 'data.layers', op: 'remove' }] } },
  { id: 'settings-edit-no-value', tool: 'modify_settings', source: 'src/tools/project.ts:66', args: { scope: 'project', edits: [{ path: 'width' }] } },
  { id: 'settings-bad-scope', tool: 'modify_settings', source: 'src/tools/project.ts:61', args: { scope: 'team', edits: [{ path: 'width', value: 1 }] } },
  // assets: big union, integers, nullable, partial().strict(), passthrough
  { id: 'create-script-asset', tool: 'create_assets', source: `${schemas}/asset.ts:261`, args: { assets: [{ type: 'script', options: { filename: 'a.js', data: { order: 1 } } }] } },
  { id: 'create-unknown-asset', tool: 'create_assets', source: `${asset}:171`, args: { assets: [{ type: 'video' }] } },
  { id: 'create-script-no-name', tool: 'create_assets', source: `${schemas}/asset.ts:261`, args: { assets: [{ type: 'script', options: {} }] } },
  { id: 'create-asset-extra-key', tool: 'create_assets', source: `${schemas}/asset.ts:243`, args: { assets: [{ type: 'folder', options: { name: 'Art', colour: 'red' } }] } },
  { id: 'asset-id-fraction', tool: 'get_asset', source: `${schemas}/common.ts:12`, args: { id: 1.5 } },
  { id: 'asset-id-above-safe', tool: 'get_asset', source: `${schemas}/common.ts:12`, args: { id: 2 ** 53 } },
  { id: 'asset-id-null', tool: 'get_asset', source: `${schemas}/common.ts:12`, args: { id: null } },
  { id: 'move-to-root', tool: 'move_assets', source: `${schemas}/common.ts:13`, args: { ids: [7], folderId: null } },
  { id: 'reimport-partial', tool: 'reimport_assets', source: `${asset}:31`, args: { ids: [7], settings: { pow2: true, meshCompression: 'draco' } } },
  { id: 'reimport-unknown-key', tool: 'reimport_assets', source: `${asset}:52`, args: { ids: [7], settings: { pow2: true, quality: 9 } } },
  { id: 'material-future-key', tool: 'set_material_properties', source: `${schemas}/asset.ts:221`, args: { assetId: 7, properties: { diffuse: [1, 0, 0], futureKey: { a: 1 } } } },
  { id: 'template-override-extra', tool: 'apply_template_overrides', source: `${asset}:53`, args: { entityId: ID, overrides: [{ resource_id: ID, override_type: 'override_new', extra: 1 }] } },
  { id: 'sprite-bad-frame', tool: 'modify_sprite_asset', source: 'src/tools/processing.ts:22', args: { id: 7, props: { frames: { 0: { name: 'a', rect: [0, 0, 1], pivot: [0, 0], border: [0, 0, 0, 0] } } } } },
  { id: 'sprite-frames', tool: 'modify_sprite_asset', source: 'src/tools/processing.ts:22', args: { id: 7, props: { frames: { 0: { name: 'a', rect: [0, 0, 1, 1], pivot: [0, 0], border: [0, 0, 0, 0] } } } } },
  // operations: discriminated union, refine, nested default
  { id: 'anim-empty-update', tool: 'modify_animation_events', source: 'src/tools/animation.ts:15', args: { assetId: 7, operations: [{ kind: 'event.update', id: 1, properties: {} }] } },
  { id: 'anim-unknown-kind', tool: 'modify_animation_events', source: 'src/tools/animation.ts:17', args: { assetId: 7, operations: [{ kind: 'event.copy', id: 1 }] } },
  { id: 'anim-bad-key-and-value', tool: 'modify_animation_events', source: 'src/tools/animation.ts:8', args: { assetId: 7, operations: [{ kind: 'event.update', id: 1, properties: { time: 2, colour: 'red' } }] } },
  { id: 'graph-default-predicate', tool: 'modify_anim_state_graph', source: 'src/tools/animstategraph.ts:83', args: { assetId: 7, operations: [{ kind: 'condition.add', transitionId: 1, properties: { parameterName: 'speed', value: 1 } }] } },
  // links: z.string().url()
  { id: 'link-valid', tool: 'store_download', source: 'src/tools/store.ts:84', args: { id: 'a', name: 'Car', license: { author: 'Ann', authorUrl: 'https://sketchfab.com/ann', license: 'by' } } },
  { id: 'link-with-spaces', tool: 'store_download', source: 'src/tools/store.ts:84', args: { id: 'a', name: 'Car', license: { author: 'Ann', authorUrl: ' https://sketchfab.com/ann lee ', license: 'by' } } },
  { id: 'link-no-scheme', tool: 'store_download', source: 'src/tools/store.ts:84', args: { id: 'a', name: 'Car', license: { author: 'Ann', authorUrl: 'sketchfab.com/ann', license: 'by' } } },
  // free-form settings
  { id: 'project-settings', tool: 'modify_project_settings', source: 'src/tools/project.ts:94', args: { settings: { width: 800, 'layers.1000': { name: 'Water' }, empty: null } } },
  { id: 'project-settings-proto', tool: 'modify_project_settings', source: 'src/tools/project.ts:94', args: { settings: JSON.parse('{"__proto__":{"a":1},"width":800}') } },
  { id: 'project-settings-text', tool: 'modify_project_settings', source: 'src/tools/project.ts:94', args: { settings: 'width=800' } },
  { id: 'scene-settings', tool: 'modify_scene_settings', source: `${schemas}/scene-settings.ts:60`, args: { settings: { render: { fog: 'exp', futureKey: 1 }, custom: { a: 1 } } } },
];
