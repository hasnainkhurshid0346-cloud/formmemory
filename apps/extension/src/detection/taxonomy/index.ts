/**
 * Taxonomy Barrel Export
 *
 * Re-exports the whole taxonomy module so other code can import
 * everything from a single path:
 *
 *   import { lookupAutocomplete, lookupKnownPattern } from '../detection/taxonomy';
 */

export * from './FieldCategories';
export * from './AutocompleteMap';
export * from './KnownPatterns';
export * from './BuiltinAliases';
export * from './SensitiveAutocomplete';