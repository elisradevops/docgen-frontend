import { describe, expect, test } from 'vitest';
import {
  buildTestContentRequestData,
  mapSuiteTextList,
  normalizeRelatedItemsRequest,
  selectRelatedItemsQueries,
  toLegacyLinkedMomRequest,
} from './testContentRequestData';

describe('testContentRequestData', () => {
  test('maps suite labels with stable fallbacks', () => {
    const result = mapSuiteTextList([
      { text: 'Suite A - (1)' },
      { name: 'Suite B', id: 2 },
      { key: 3 },
      {},
      null,
    ]);

    expect(result).toEqual(['Suite A - (1)', 'Suite B', '3']);
  });

  test('STD keeps includeHardCopyRun and omits flatten parameter', () => {
    const data = buildTestContentRequestData({
      selectedTestPlanKey: 12,
      selectedTestPlanText: 'Plan 12',
      testSuiteIdList: [10, 11],
      selectedTestSuites: [{ text: 'Suite X' }],
      isSuiteSpecific: true,
      nonRecursiveTestSuiteIdList: [10],
      includeAttachments: true,
      attachmentType: 'asEmbedded',
      includeHardCopyRun: true,
      includeAttachmentContent: false,
      includeRequirements: true,
      includeCustomerId: false,
      traceAnalysisRequest: { traceAnalysisMode: 'none' },
      relatedItemsRequest: { relatedItemsMode: 'none' },
      isStpMode: false,
    });

    expect(data.includeHardCopyRun).toBe(true);
    expect(data).not.toHaveProperty('flatSuiteTestCases');
  });

  test('STP forces includeHardCopyRun=false and omits flatten parameter', () => {
    const data = buildTestContentRequestData({
      selectedTestPlanKey: 20,
      selectedTestPlanText: 'Plan 20',
      testSuiteIdList: [33],
      selectedTestSuites: [{ text: 'Suite Y' }],
      isSuiteSpecific: true,
      nonRecursiveTestSuiteIdList: [33],
      includeAttachments: false,
      attachmentType: 'asLinked',
      includeHardCopyRun: true,
      includeAttachmentContent: false,
      includeRequirements: false,
      includeCustomerId: false,
      traceAnalysisRequest: { traceAnalysisMode: 'none' },
      relatedItemsRequest: { relatedItemsMode: 'none' },
      isStpMode: true,
    });

    expect(data.includeHardCopyRun).toBe(false);
    expect(data).not.toHaveProperty('flatSuiteTestCases');
  });

  describe('normalizeRelatedItemsRequest', () => {
    test('returns the current relatedItemsRequest as-is', () => {
      const relatedItemsRequest = { relatedItemsMode: 'query', relatedItemsQuery: { id: 'q1' } };
      expect(normalizeRelatedItemsRequest({ relatedItemsRequest })).toBe(relatedItemsRequest);
    });

    test('maps a legacy linkedMomRequest from favorites saved before the rename', () => {
      const saved = { linkedMomRequest: { linkedMomMode: 'query', linkedMomQuery: { id: 'q1', title: 'Q' } } };
      expect(normalizeRelatedItemsRequest(saved)).toEqual({
        relatedItemsMode: 'query',
        relatedItemsQuery: { id: 'q1', title: 'Q' },
      });
    });

    test('prefers relatedItemsRequest when both shapes are present', () => {
      const saved = {
        relatedItemsRequest: { relatedItemsMode: 'relation' },
        linkedMomRequest: { linkedMomMode: 'query' },
      };
      expect(normalizeRelatedItemsRequest(saved)).toEqual({ relatedItemsMode: 'relation' });
    });

    test('returns undefined for empty or missing saved data', () => {
      expect(normalizeRelatedItemsRequest(undefined)).toBeUndefined();
      expect(normalizeRelatedItemsRequest({})).toBeUndefined();
    });
  });

  describe('legacy Linked MOM compatibility', () => {
    test('request also carries a legacy linkedMomRequest copy for an older content-control', () => {
      const relatedItemsRequest = { relatedItemsMode: 'query', relatedItemsQuery: { id: 'q1' } };
      const data = buildTestContentRequestData({ relatedItemsRequest, isStpMode: false });
      expect(data.relatedItemsRequest).toBe(relatedItemsRequest);
      expect(data.linkedMomRequest).toEqual({ linkedMomMode: 'query', linkedMomQuery: { id: 'q1' } });
    });

    test('toLegacyLinkedMomRequest returns undefined without a request', () => {
      expect(toLegacyLinkedMomRequest(undefined)).toBeUndefined();
    });

    test('legacy copy round-trips through normalizeRelatedItemsRequest', () => {
      const relatedItemsRequest = { relatedItemsMode: 'relation', relatedItemsQuery: null };
      const linkedMomRequest = toLegacyLinkedMomRequest(relatedItemsRequest);
      expect(normalizeRelatedItemsRequest({ linkedMomRequest })).toEqual(relatedItemsRequest);
    });

    test('selectRelatedItemsQueries prefers the current shape', () => {
      const relatedItemsQueries = { relatedItemsTree: { id: 'new' } };
      expect(
        selectRelatedItemsQueries({ relatedItemsQueries, linkedMomQueries: { linkedMomTree: { id: 'old' } } })
      ).toBe(relatedItemsQueries);
    });

    test('selectRelatedItemsQueries reads the legacy shape from an older content-control', () => {
      expect(selectRelatedItemsQueries({ linkedMomQueries: { linkedMomTree: { id: 'old' } } })).toEqual({
        relatedItemsTree: { id: 'old' },
      });
      expect(selectRelatedItemsQueries({ linkedMomQueries: null })).toBeNull();
    });

    test('selectRelatedItemsQueries returns undefined when neither shape is present', () => {
      expect(selectRelatedItemsQueries(undefined)).toBeUndefined();
      expect(selectRelatedItemsQueries({})).toBeUndefined();
    });
  });
});
