export const mapSuiteTextList = (selectedTestSuites) =>
  Array.isArray(selectedTestSuites)
    ? selectedTestSuites
        .map((s) => s?.text || s?.name || String(s?.id ?? s?.key ?? ''))
        .filter(Boolean)
    : [];

// Favorites saved before the "Linked MOM" -> "Related Items" rename store this section as
// `linkedMomRequest` with `linkedMomMode` / `linkedMomQuery`; map that legacy shape on restore.
export const normalizeRelatedItemsRequest = (savedData) => {
  if (!savedData) return undefined;
  if (savedData.relatedItemsRequest) return savedData.relatedItemsRequest;
  const legacy = savedData.linkedMomRequest;
  if (!legacy) return undefined;
  const { linkedMomMode, linkedMomQuery, ...rest } = legacy;
  return {
    ...rest,
    ...(linkedMomMode !== undefined && { relatedItemsMode: linkedMomMode }),
    ...(linkedMomQuery !== undefined && { relatedItemsQuery: linkedMomQuery }),
  };
};

// legacy Linked MOM name — keep until every deployment runs the Related Items versions.
// An older content-control only understands `linkedMomRequest`, so the request carries that copy too.
export const toLegacyLinkedMomRequest = (relatedItemsRequest) => {
  if (!relatedItemsRequest) return undefined;
  const { relatedItemsMode, relatedItemsQuery, ...rest } = relatedItemsRequest;
  return {
    ...rest,
    ...(relatedItemsMode !== undefined && { linkedMomMode: relatedItemsMode }),
    ...(relatedItemsQuery !== undefined && { linkedMomQuery: relatedItemsQuery }),
  };
};

// legacy Linked MOM name — keep until every deployment runs the Related Items versions.
// An older content-control returns the shared queries as `linkedMomQueries.linkedMomTree`.
export const selectRelatedItemsQueries = (acquiredTrees) => {
  if (!acquiredTrees) return undefined;
  const { relatedItemsQueries, linkedMomQueries } = acquiredTrees;
  if (relatedItemsQueries !== undefined) return relatedItemsQueries;
  if (linkedMomQueries === undefined) return undefined;
  if (linkedMomQueries === null) return null;
  return { relatedItemsTree: linkedMomQueries.linkedMomTree ?? null };
};

export const buildTestContentRequestData = ({
  selectedTestPlanKey,
  selectedTestPlanText,
  testSuiteIdList,
  selectedTestSuites,
  isSuiteSpecific,
  nonRecursiveTestSuiteIdList,
  includeAttachments,
  attachmentType,
  includeHardCopyRun,
  includeAttachmentContent,
  includeRequirements,
  includeCustomerId,
  traceAnalysisRequest,
  relatedItemsRequest,
  isStpMode,
}) => ({
  testPlanId: selectedTestPlanKey,
  testPlanText: selectedTestPlanText || '',
  testSuiteArray: testSuiteIdList,
  testSuiteTextList: mapSuiteTextList(selectedTestSuites),
  isSuiteSpecific,
  nonRecursiveTestSuiteIdList,
  includeAttachments,
  attachmentType,
  includeHardCopyRun: isStpMode ? false : includeHardCopyRun,
  includeAttachmentContent,
  includeRequirements,
  includeCustomerId,
  traceAnalysisRequest,
  relatedItemsRequest,
  linkedMomRequest: toLegacyLinkedMomRequest(relatedItemsRequest),
});
