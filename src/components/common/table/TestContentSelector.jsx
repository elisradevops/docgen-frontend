import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
/**
 * TestContentSelector (STD/STP)
 * Manages test plan/suites and related options for test-based document tabs.
 * Uses useTabStatePersistence to restore/save state with proper gating and provides
 * dependency-aware re-apply flows for shared queries and test plans/suites.
 */
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import {
  Box,
  Radio,
  RadioGroup,
  FormLabel,
  Grid,
  Button,
  Typography,
  Stack,
  Divider,
} from '@mui/material';
import TraceAnalysisDialog from '../../dialogs/TraceAnalysisDialog';
import FieldDisplayMappingDialog from '../../dialogs/FieldDisplayMappingDialog';
import { deriveFieldList } from '../../../utils/traceColumnFields';
import { observer } from 'mobx-react';
import { validateQuery } from '../../../utils/queryValidation';
import { toast } from 'react-toastify';
import RelatedItemsDialog from '../../dialogs/RelatedItemsDialog';
import SettingsDisplay from '../SettingsDisplay';
import SmartAutocomplete from '../SmartAutocomplete';
import SectionCard from '../../layout/SectionCard';
import logger from '../../../utils/logger';
import { suiteIdCollection } from '../../../utils/sessionPersistence';
import useTabStatePersistence from '../../../hooks/useTabStatePersistence';
import RestoreBackdrop from '../RestoreBackdrop';
import { buildTestContentRequestData, normalizeRelatedItemsRequest } from './testContentRequestData';
import { describeColumnDrift, hasColumnDrift, pruneStaleFieldConfig } from '../../../utils/columnDrift';
import ColumnDriftToast from '../ColumnDriftToast';

const defaultSelectedQueries = {
  traceAnalysisMode: 'none',
  reqTestQuery: null,
  testReqQuery: null,
  includeCommonColumnsMode: 'both',
  fieldDisplayMapping: {},
  fieldVisibility: {},
  fieldOrder: {},
  columnMetadata: {},
  sortBy: { 'req-test': 'query', 'test-req': 'query' },
};

const defaultRelatedItemsRequest = {
  relatedItemsMode: 'none',
  relatedItemsQuery: null,
};

const TestContentSelector = observer(
  ({
    store,
    contentControlTitle,
    type,
    skin,
    editingMode,
    addToDocumentRequestObject,
    contentControlIndex,
    documentMode = 'std',
  }) => {
    const isStpMode = String(documentMode || '').toLowerCase() === 'stp';
    const selectorTag = isStpMode ? 'STP' : 'STD';
    const [selectedTestPlan, setSelectedTestPlan] = useState({ key: '', text: '' });
    const [selectedTestSuites, setSelectedTestSuites] = useState([]);
    const [isSuiteSpecific, setIsSuiteSpecific] = useState(false);

    const [includeHardCopyRun, setIncludeHardCopyRun] = useState(false);
    const [includeAttachments, setIncludeAttachments] = useState(false);
    const [attachmentType, setAttachmentType] = useState('asEmbedded');
    const [includeAttachmentContent, setIncludeAttachmentContent] = useState(false);
    const [includeRequirements, setIncludeRequirements] = useState(false);
    const [includeCustomerId, setIncludeCustomerId] = useState(false);

    const [relatedItemsRequest, setRelatedItemsRequest] = useState(defaultRelatedItemsRequest);
    const [traceAnalysisRequest, setTraceAnalysisRequest] = useState(defaultSelectedQueries);
    // isRestoring/restoreReady provided by useTabStatePersistence below

    const UpdateDocumentRequestObject = useCallback(() => {
      if (!store?.docType) {
        logger.debug(`[${selectorTag}] UpdateDocumentRequestObject skipped: docType missing`);
        return; // wait until docType is set to avoid writing under a wrong/empty key
      }
      logger.debug(
        `[${selectorTag}] UpdateDocumentRequestObject: plan=${selectedTestPlan?.key || ''} suitesSel=${
          (selectedTestSuites || []).length
        } suiteSpecific=${isSuiteSpecific}`
      );
      let testSuiteIdList;
      let nonRecursiveTestSuiteIdList;
      if (isSuiteSpecific) {
        const { testSuiteArray, nonRecursiveTestSuiteIdList: nonRec } = suiteIdCollection(selectedTestSuites, store);
        testSuiteIdList = testSuiteArray;
        nonRecursiveTestSuiteIdList = nonRec;
      }
      addToDocumentRequestObject(
        {
          type,
          title: contentControlTitle,
          skin,
          headingLevel: 1,
          data: buildTestContentRequestData({
            selectedTestPlanKey: selectedTestPlan.key,
            selectedTestPlanText: selectedTestPlan.text,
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
          }),
        },
        contentControlIndex
      );
    }, [
      isSuiteSpecific,
      addToDocumentRequestObject,
      type,
      contentControlTitle,
      skin,
      selectedTestPlan.key,
      includeAttachments,
      attachmentType,
      includeHardCopyRun,
      includeAttachmentContent,
      includeRequirements,
      includeCustomerId,
      traceAnalysisRequest,
      relatedItemsRequest,
      contentControlIndex,
      selectedTestSuites,
      selectedTestPlan.text,
      store,
      isStpMode,
      selectorTag,
    ]);

    // Save on state changes, but only after restore completes

    // Persist restored state once restoration completes (captures cases where values changed only during restore)

    useEffect(() => {
      let isValid = true;
      let message = '';
      if (!selectedTestPlan?.key) {
        isValid = false;
        message = 'Select a test plan';
      } else if (isSuiteSpecific && (!Array.isArray(selectedTestSuites) || selectedTestSuites.length === 0)) {
        isValid = false;
        message = 'Select at least one suite or disable suite-specific selection';
      }
      try {
        store.setValidationState(contentControlIndex, 'testContent', {
          isValid,
          message,
        });
        store.clearValidationForIndex(contentControlIndex, 'init');
      } catch {
        /* empty */
      }
      return () => {
        try {
          store.clearValidationForIndex(contentControlIndex, 'testContent');
        } catch {
          /* empty */
        }
      };
    }, [selectedTestPlan?.key, isSuiteSpecific, selectedTestSuites, store, contentControlIndex]);

    const handleTestPlanChanged = useCallback(
      async (value) => {
        logger.debug(`[${selectorTag}] handleTestPlanChanged: ${value?.key || ''}`);
        const waitForSuitesToLoad = async () => {
          const deadline = Date.now() + 10000;
          while (store.loadingState?.testSuiteListLoading) {
            if (Date.now() > deadline) break;
            await new Promise((r) => setTimeout(r, 50));
          }
        };
        store.fetchTestSuitesList(value.key);
        await waitForSuitesToLoad();
        setSelectedTestSuites([]);
        if (value.text) {
          const testPlanNameForFile = value.text.trim().replace(/\./g, '-').replace(/\s+/g, '_');
          store.setContextName(testPlanNameForFile);
        }
        setSelectedTestPlan(value || { key: '', text: '' });
      },
      [selectorTag, store]
    );

    const processTestPlanSelection = useCallback(
      async (dataToSave) => {
        const { testPlanId } = dataToSave || {};
        if (!testPlanId) return;
        const testPlan = store.testPlansList.find((tp) => tp.id === testPlanId);
        if (!testPlan) {
          toast.warn(`Test plan with ID ${testPlanId} not found`);
          return;
        }
        await handleTestPlanChanged({ key: testPlanId, text: testPlan.name });
      },
      [store.testPlansList, handleTestPlanChanged]
    );

    const processGeneralSettings = useCallback((dataToSave) => {
      const {
        includeAttachments,
        attachmentType,
        includeHardCopyRun,
        includeAttachmentContent,
        includeRequirements,
        includeCustomerId,
      } = dataToSave;
      setIncludeAttachments(includeAttachments);
      setAttachmentType(attachmentType);
      setIncludeHardCopyRun(isStpMode ? false : includeHardCopyRun);
      setIncludeAttachmentContent(includeAttachmentContent);
      setIncludeRequirements(includeRequirements);
      setIncludeCustomerId(includeCustomerId);
    }, [isStpMode]);

    const processTraceAnalysisRequest = useCallback(
      (incoming) => {
        if (!incoming || !store.sharedQueries) return;
        const validated = { ...incoming };
        // Sanitize legacy type-keyed maps (pre-per-query-column-settings shape)
        const sanitizeFieldMap = (raw) => {
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
          if ('Requirement' in raw || 'Test Case' in raw) return {};
          return raw;
        };
        validated.fieldDisplayMapping = sanitizeFieldMap(incoming.fieldDisplayMapping);
        validated.fieldVisibility = sanitizeFieldMap(incoming.fieldVisibility);
        validated.fieldOrder = sanitizeFieldMap(incoming.fieldOrder);
        validated.columnMetadata = {}; // always re-fetched; never trust persisted metadata
        if (incoming.reqTestQuery && store.sharedQueries?.acquiredTrees?.reqTestTree) {
          const validReqTestQuery = validateQuery(
            [store.sharedQueries.acquiredTrees.reqTestTree],
            incoming.reqTestQuery
          );
          if (!validReqTestQuery && incoming.reqTestQuery) {
            toast.warn(`Previously selected Req-Test query "${incoming.reqTestQuery.title}" not found or invalid`);
          }
          validated.reqTestQuery = validReqTestQuery;
        }
        if (incoming.testReqQuery && store.sharedQueries?.acquiredTrees?.testReqTree) {
          const validTestReqQuery = validateQuery(
            [store.sharedQueries.acquiredTrees.testReqTree],
            incoming.testReqQuery
          );
          if (!validTestReqQuery && incoming.testReqQuery) {
            toast.warn(`Previously selected Test-Req query "${incoming.testReqQuery.title}" not found or invalid`);
          }
          validated.testReqQuery = validTestReqQuery;
        }
        setTraceAnalysisRequest(validated);
      },
      [store.sharedQueries]
    );

    const processRelatedItemsRequest = useCallback(
      (incoming) => {
        if (!incoming || !store.sharedQueries) return;
        const validated = { ...incoming };
        if (incoming.relatedItemsQuery && store.sharedQueries?.acquiredTrees?.relatedItemsTree) {
          const validRelatedItemsQuery = validateQuery(
            [store.sharedQueries.acquiredTrees.relatedItemsTree],
            incoming.relatedItemsQuery
          );
          if (!validRelatedItemsQuery && incoming.relatedItemsQuery) {
            toast.warn(`Previously selected Related Items query "${incoming.relatedItemsQuery.title}" not found or invalid`);
          }
          validated.relatedItemsQuery = validRelatedItemsQuery;
        }
        setRelatedItemsRequest(validated);
      },
      [store.sharedQueries]
    );

    const processTestSuiteSelections = useCallback(
      (dataToSave) => {
        const { nonRecursiveTestSuiteIdList } = dataToSave;
        const testSuiteList = store.getTestSuiteList;
        if (nonRecursiveTestSuiteIdList?.length > 0) {
          const validTestSuites = nonRecursiveTestSuiteIdList
            .map((suiteId) => testSuiteList.find((suite) => suite.id === suiteId))
            .filter(Boolean)
            .map((suite) => ({
              ...suite,
              key: suite.id,
              id: suite.id,
              text: `${suite.name} - (${suite.id})`,
            }));
          if (validTestSuites.length > 0) {
            setIsSuiteSpecific(true);
            setSelectedTestSuites(validTestSuites);
          }
        } else {
          setIsSuiteSpecific(false);
          setSelectedTestSuites([]);
        }
      },
      [store.getTestSuiteList]
    );

    const savedDataRef = React.useRef(null);

    const applySavedData = useCallback(
      async (dataToSave) => {
        try {
          logger.debug(`[${selectorTag}] applySavedData: begin`);
          await processTestPlanSelection(dataToSave);
          // Ensure suites are available before applying saved suite choices
          try {
            const deadline = Date.now() + 10000;
            while (store.loadingState?.testSuiteListLoading) {
              if (Date.now() > deadline) break;
              await new Promise((r) => setTimeout(r, 50));
            }
          } catch (e) { void e; }
          processGeneralSettings(dataToSave);
          processTraceAnalysisRequest(dataToSave.traceAnalysisRequest);
          processRelatedItemsRequest(normalizeRelatedItemsRequest(dataToSave));
          processTestSuiteSelections(dataToSave);
          savedDataRef.current = dataToSave;
          logger.debug(`[${selectorTag}] applySavedData: applied`);
        } catch (error) {
          logger.error('Error loading saved data:', error);
          toast.error(`Error loading favorite data: ${error.message}`);
        }
      },
      [
        processGeneralSettings,
        processTestPlanSelection,
        processTestSuiteSelections,
        processTraceAnalysisRequest,
        processRelatedItemsRequest,
        selectorTag,
        store.loadingState?.testSuiteListLoading,
      ]
    );

    const resetLocalState = useCallback(() => {
      setSelectedTestPlan({ key: '', text: '' });
      setSelectedTestSuites([]);
      setIsSuiteSpecific(false);
      setIncludeHardCopyRun(false);
      setIncludeAttachments(false);
      setAttachmentType('asEmbedded');
      setIncludeAttachmentContent(false);
      setIncludeRequirements(false);
      setIncludeCustomerId(false);
      setTraceAnalysisRequest(defaultSelectedQueries);
      setRelatedItemsRequest(defaultRelatedItemsRequest);
      savedDataRef.current = null;
    }, []);

    useEffect(() => {
      if (isStpMode) {
        setIncludeHardCopyRun(false);
      }
    }, [isStpMode]);

    const { isRestoring, restoreReady } = useTabStatePersistence({
      store,
      contentControlIndex,
      applySavedData,
      resetLocalState,
    });

    // Save on state changes, but only after restore completes
    useEffect(() => {
      if (editingMode === false && !isRestoring && restoreReady) {
        logger.debug(
          `[${selectorTag}] Trigger save effect: isRestoring=${isRestoring} restoreReady=${restoreReady}`
        );
        UpdateDocumentRequestObject();
      }
    }, [
      selectedTestPlan,
      isSuiteSpecific,
      selectedTestSuites,
      includeHardCopyRun,
      includeAttachments,
      attachmentType,
      includeAttachmentContent,
      includeRequirements,
      includeCustomerId,
      traceAnalysisRequest,
      relatedItemsRequest,
      editingMode,
      UpdateDocumentRequestObject,
      isRestoring,
      store.docType,
      restoreReady,
      selectorTag,
    ]);

    // Persist restored state once restoration completes (captures cases where values changed only during restore)
    useEffect(() => {
      if (editingMode === false && !isRestoring && restoreReady) {
        UpdateDocumentRequestObject();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isRestoring, restoreReady]);

    // Re-apply query-dependent parts once shared queries are available (handles late arrivals)
    useEffect(() => {
      if (!savedDataRef.current) return;
      if (!store?.sharedQueries?.acquiredTrees) return;
      try {
        logger.debug(`[${selectorTag}] Re-apply queries after sharedQueries ready`);
        processTraceAnalysisRequest(savedDataRef.current.traceAnalysisRequest);
        processRelatedItemsRequest(normalizeRelatedItemsRequest(savedDataRef.current));
      } catch (e) { void e; }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectorTag, store.sharedQueries]);

    // Fetch per-side valid columns from backend — used both on trace query change and as the
    // semi-live "refresh" the Column Settings dialog triggers on open / via its refresh button.
    // A generation counter (not just a busy flag) ensures a stale in-flight response never
    // overwrites state once a newer request has been issued for a different query selection.
    const [isRefreshingColumns, setIsRefreshingColumns] = useState(false);
    const columnsFetchGenerationRef = useRef(0);

    // Flags that the state currently in traceAnalysisRequest came from a favorite load, so the
    // next successful column fetch should check for ADO column drift vs. the saved config.
    // store.selectedFavorite is the same signal useTabStatePersistence uses to distinguish a
    // favorite load from a session restore, so this only fires on an actual favorite load.
    const pendingFavoriteColumnCheckRef = useRef(false);
    useEffect(() => {
      if (store.selectedFavorite?.dataToSave) pendingFavoriteColumnCheckRef.current = true;
    }, [store.selectedFavorite]);

    // Reassigned every render so it always closes over the LATEST traceAnalysisRequest.
    // Without this, a useCallback memoized only on [mode, reqTestQuery?.id, testReqQuery?.id]
    // would keep using stale fieldOrder/fieldDisplayMapping/fieldVisibility on any refresh
    // triggered without those ids changing (dialog refresh button, dialog reopen, reselecting
    // the same favorite) — reporting a column as "removed" even after it was re-added in ADO.
    const refreshTraceColumnsImplRef = useRef();
    refreshTraceColumnsImplRef.current = async () => {
      const current = traceAnalysisRequest;
      if (current.traceAnalysisMode !== 'query' || (!current.reqTestQuery && !current.testReqQuery)) {
        pendingFavoriteColumnCheckRef.current = false;
        return;
      }
      const generation = ++columnsFetchGenerationRef.current;
      setIsRefreshingColumns(true);
      try {
        const result = await store.fetchTraceColumns({
          reqTestQuery: current.reqTestQuery,
          testReqQuery: current.testReqQuery,
        });
        if (generation !== columnsFetchGenerationRef.current) return; // superseded by a newer request

        const fieldsByQuery = deriveFieldList(current.traceAnalysisMode, current.reqTestQuery, current.testReqQuery, result);
        const queries = { 'req-test': current.reqTestQuery, 'test-req': current.testReqQuery };

        // Prune saved rename/hide/order entries for columns no longer in ADO — otherwise a
        // deleted column's stale entry keeps counting as a "pending change" in the trigger badge
        // forever, even though the dialog correctly stops showing that column. Computed before
        // the drift toast so the toast can tell the user whether this fix still needs saving.
        const pruned = pruneStaleFieldConfig(fieldsByQuery, queries, current.fieldOrder, current.fieldVisibility, current.fieldDisplayMapping);

        if (pendingFavoriteColumnCheckRef.current) {
          pendingFavoriteColumnCheckRef.current = false;
          const drift = describeColumnDrift(fieldsByQuery, queries, current.fieldOrder, current.fieldDisplayMapping, current.fieldVisibility);
          if (hasColumnDrift(drift)) {
            toast.info(<ColumnDriftToast drift={drift} wasPruned={pruned.changed} />, { autoClose: 10000 });
          }
        }

        setTraceAnalysisRequest((prev) => ({
          ...prev,
          columnMetadata: result,
          fieldOrder: pruned.fieldOrder,
          fieldVisibility: pruned.fieldVisibility,
          fieldDisplayMapping: pruned.fieldDisplayMapping,
        }));
      } catch {
        // best-effort: failure is non-blocking, dialog falls back to merged columns
      } finally {
        if (generation === columnsFetchGenerationRef.current) setIsRefreshingColumns(false);
      }
    };

    // Stable identity (safe to pass as a prop without causing extra effect re-runs) that always
    // delegates to the latest implementation above.
    const refreshTraceColumns = useCallback(() => refreshTraceColumnsImplRef.current(), []);

    useEffect(() => {
      refreshTraceColumns();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [traceAnalysisRequest.traceAnalysisMode, traceAnalysisRequest.reqTestQuery?.id, traceAnalysisRequest.testReqQuery?.id]);

    // Re-apply saved test plan (and then suites) once test plans become available
    useEffect(() => {
      const saved = savedDataRef.current;
      if (!saved) return;
      if (selectedTestPlan?.key) return;
      if (!Array.isArray(store.testPlansList) || store.testPlansList.length === 0) return;
      logger.debug(`[${selectorTag}] Re-apply saved test plan now that testPlansList is available`);
      (async () => {
        try {
          await processTestPlanSelection(saved);
          // wait for suites to load then apply saved suite selection
          const deadline = Date.now() + 10000;
          while (store.loadingState?.testSuiteListLoading) {
            if (Date.now() > deadline) break;
            await new Promise((r) => setTimeout(r, 50));
          }
          processTestSuiteSelections(saved);
        } catch (e) { void e; }
      })();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectorTag, store.testPlansList]);

    // Favorite/Session restoration handled by useTabStatePersistence

    useEffect(() => {
      if (!selectedTestPlan?.key) {
        setSelectedTestSuites([]);
      }
    }, [selectedTestPlan?.key]);

    const testPlanOptions = useMemo(() => {
      const plans = store.testPlansList || store.testPlanList || [];
      return plans.map((plan) => ({ key: plan.id, text: plan.name }));
    }, [store.testPlansList, store.testPlanList]);

    const suiteById = useMemo(() => {
      const map = new Map();
      (store.testSuiteList || []).forEach((suite) => map.set(suite.id, suite));
      return map;
    }, [store.testSuiteList]);

    const suiteOptions = useMemo(() => {
      if (!selectedTestPlan?.key) return [];
      return (store.testSuiteList || []).map((suite) => ({
        ...suite,
        key: suite.id,
        id: suite.id,
        text: `${suite.name} - (${suite.id})`,
      }));
    }, [selectedTestPlan?.key, store.testSuiteList]);

    // Clear handled by hook's onClearTabState

    const relatedItemsEnabled = relatedItemsRequest?.relatedItemsMode && relatedItemsRequest.relatedItemsMode !== 'none';
    const traceAnalysisEnabled = traceAnalysisRequest?.traceAnalysisMode && traceAnalysisRequest.traceAnalysisMode !== 'none';

    const relatedItemsSummary = relatedItemsEnabled
      ? [
          relatedItemsRequest.relatedItemsMode === 'relation'
            ? 'Include related MOMs'
            : `Query: ${relatedItemsRequest.relatedItemsQuery?.value || 'Not selected'}`,
        ]
      : undefined;

    const traceAnalysisSummary = traceAnalysisEnabled
      ? [
          traceAnalysisRequest.traceAnalysisMode === 'linkedRequirement'
            ? 'Requirements from linked trace'
            : 'Requirements from queries',
        ].filter(Boolean)
      : undefined;

    return (
      <>
      <Stack spacing={1.5}>
        <SectionCard
          title='Test Plan and Suites'
          description='Choose a test plan and optionally limit the suites included in the document.'
        >
          <Stack spacing={1.25}>
            <SmartAutocomplete
              disableClearable
              autoHighlight
              openOnFocus
              options={testPlanOptions}
              label='Test Plan'
              value={selectedTestPlan}
              onChange={async (_event, newValue) => {
                if (!newValue) {
                  setSelectedTestPlan({ key: '', text: '' });
                  setSelectedTestSuites([]);
                  return;
                }
                await handleTestPlanChanged(newValue);
              }}
            />
            <Stack spacing={0.75}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={isSuiteSpecific}
                    onChange={(_event, checked) => setIsSuiteSpecific(checked)}
                  />
                }
                label='Limit to specific suites'
              />
              {isSuiteSpecific ? (
                <SmartAutocomplete
                  multiple
                  disableCloseOnSelect
                  autoHighlight
                  openOnFocus
                  showCheckbox
                  options={suiteOptions}
                  groupBy={(option) => {
                    const parent = suiteById.get(option.parent);
                    return parent ? `Parent: ${parent.name}` : 'Top Level';
                  }}
                  label='Suites'
                  textFieldProps={{
                    helperText: selectedTestPlan?.key
                      ? 'Descendants are automatically included'
                      : 'Select a test plan first',
                  }}
                  value={selectedTestSuites}
                  onChange={(_event, newValue) => {
                    setSelectedTestSuites(newValue || []);
                  }}
                />
              ) : null}
            </Stack>
            {!isStpMode && (
              <>
                <Divider flexItem />
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems='flex-start'>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={includeHardCopyRun}
                        onChange={(_event, checked) => setIncludeHardCopyRun(checked)}
                      />
                    }
                    label='Generate manual hard copy run'
                  />
                </Stack>
              </>
            )}
          </Stack>
        </SectionCard>

        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <SectionCard
              title='Automation Queries'
              description='Configure related items and trace analysis queries to enrich the output.'
              compact
            >
              <Stack spacing={1.25}>
                <SettingsDisplay
                  title='Related Items'
                  settings={relatedItemsSummary || []}
                  emptyMessage='Use linked relations or queries to pull MOM data.'
                  actions={
                    <RelatedItemsDialog
                      store={store}
                      sharedQueries={store.sharedQueries}
                      prevRelatedItemsRequest={relatedItemsRequest}
                      onRelatedItemsChange={setRelatedItemsRequest}
                    />
                  }
                />

                <SettingsDisplay
                  title='Trace Analysis'
                  settings={traceAnalysisSummary || []}
                  emptyMessage='Pull requirements traceability based on linked items or queries.'
                  actions={
                    <Box sx={{ display: 'flex', gap: 0.5, border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 0.5 }}>
                      <TraceAnalysisDialog
                        store={store}
                        sharedQueries={store.sharedQueries}
                        prevTraceAnalysisRequest={traceAnalysisRequest}
                        onTraceAnalysisChange={setTraceAnalysisRequest}
                      />
                      <FieldDisplayMappingDialog
                        fieldDisplayMapping={traceAnalysisRequest.fieldDisplayMapping || {}}
                        onMappingChange={(mapping) =>
                          setTraceAnalysisRequest((prev) => ({ ...prev, fieldDisplayMapping: mapping }))
                        }
                        fieldVisibility={traceAnalysisRequest.fieldVisibility || {}}
                        onVisibilityChange={(visibility) =>
                          setTraceAnalysisRequest((prev) => ({ ...prev, fieldVisibility: visibility }))
                        }
                        fieldOrder={traceAnalysisRequest.fieldOrder || {}}
                        onOrderChange={(order) =>
                          setTraceAnalysisRequest((prev) => ({ ...prev, fieldOrder: order }))
                        }
                        traceAnalysisMode={traceAnalysisRequest.traceAnalysisMode}
                        reqTestQuery={traceAnalysisRequest.reqTestQuery}
                        testReqQuery={traceAnalysisRequest.testReqQuery}
                        columnMetadata={traceAnalysisRequest.columnMetadata || {}}
                        onRefreshColumns={refreshTraceColumns}
                        isRefreshingColumns={isRefreshingColumns}
                      />
                    </Box>
                  }
                />
              </Stack>
            </SectionCard>
          </Grid>

          <Grid size={{ xs: 12, lg: 4 }}>
            <Stack spacing={1.5}>
              <SectionCard
                title='Attachments'
                compact
                enableToggle='Enable'
                enabled={includeAttachments}
                onToggle={(_event, checked) => setIncludeAttachments(checked)}
              >
                {includeAttachments ? (
                  <Stack spacing={1.25}>
                    <FormLabel>Attachment type</FormLabel>
                    <RadioGroup value={attachmentType} onChange={(_event, value) => setAttachmentType(value)}>
                      <FormControlLabel value='asEmbedded' control={<Radio />} label='Embed attachments' />
                      <FormControlLabel value='asLinked' control={<Radio />} label='Link attachments' />
                    </RadioGroup>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={includeAttachmentContent}
                          onChange={(_event, checked) => setIncludeAttachmentContent(checked)}
                        />
                      }
                      label='Include attachment contents'
                    />
                  </Stack>
                ) : (
                  <Typography variant='body2' color='text.secondary'>Attachments will be skipped.</Typography>
                )}
              </SectionCard>

              <SectionCard
                title='Requirements'
                compact
                enableToggle='Enable'
                enabled={includeRequirements}
                onToggle={(_event, checked) => {
                  setIncludeRequirements(checked);
                  if (!checked) setIncludeCustomerId(false);
                }}
              >
                {includeRequirements ? (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={includeCustomerId}
                        onChange={(_event, checked) => setIncludeCustomerId(checked)}
                      />
                    }
                    label='Include customer ID'
                  />
                ) : (
                  <Typography variant='body2' color='text.secondary'>Requirements will be omitted.</Typography>
                )}
              </SectionCard>
            </Stack>
          </Grid>
        </Grid>

        {editingMode ? (
          <Box>
            <Button variant='contained' onClick={UpdateDocumentRequestObject}>
              Add Content To Document
            </Button>
          </Box>
        ) : null}
      </Stack>
      <RestoreBackdrop open={!!isRestoring} label={`Restoring ${selectorTag} selection…`} />
      </>
    );
  }
);

export default TestContentSelector;
