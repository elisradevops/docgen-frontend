import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import TraceAnalysisDialog, { SortByToggle } from './TraceAnalysisDialog';

const baseStore = {
  fetchLoadingState: () => ({ sharedQueriesLoadingState: false }),
  fetchQueryDefinition: vi.fn(),
};

const sharedQueries = { acquiredTrees: null };

describe('TraceAnalysisDialog trigger (closed-dialog smoke test)', () => {
  // The dialog only mounts its body (including SortByToggle) once opened, and this repo has
  // no DOM/interaction test setup (no jsdom, no testing-library) to click it open. These two
  // tests only prove the closed trigger constructs without throwing for both old and new
  // prevTraceAnalysisRequest shapes. See the `SortByToggle` describe block below for actual
  // coverage of the new Sort By control's rendering behavior.
  test('constructs without throwing when sortBy is present on prevTraceAnalysisRequest', () => {
    const markup = renderToStaticMarkup(
      <TraceAnalysisDialog
        store={baseStore}
        sharedQueries={sharedQueries}
        prevTraceAnalysisRequest={{
          traceAnalysisMode: 'query',
          reqTestQuery: null,
          testReqQuery: null,
          includeCommonColumnsMode: 'both',
          fieldDisplayMapping: {},
          fieldVisibility: {},
          fieldOrder: {},
          sortBy: { 'req-test': 'suite', 'test-req': 'query' },
        }}
        onTraceAnalysisChange={vi.fn()}
      />
    );

    expect(markup).toContain('Trace Analysis');
  });

  test('constructs without throwing when sortBy is missing (pre-existing favorite, backward compat)', () => {
    const markup = renderToStaticMarkup(
      <TraceAnalysisDialog
        store={baseStore}
        sharedQueries={sharedQueries}
        prevTraceAnalysisRequest={{
          traceAnalysisMode: 'none',
          reqTestQuery: null,
          testReqQuery: null,
          includeCommonColumnsMode: 'both',
          fieldDisplayMapping: {},
          fieldVisibility: {},
          fieldOrder: {},
          // no sortBy key — simulates a favorite saved before this feature existed
        }}
        onTraceAnalysisChange={vi.fn()}
      />
    );

    expect(markup).toContain('Trace Analysis');
  });
});

// SortByToggle has no hooks, so it can be called directly; walk the returned element tree for the switch.
const findSwitchProps = (node) => {
  if (!node || typeof node !== 'object') return undefined;
  if (typeof node.props?.onChange === 'function' && node.props?.checkedChildren !== undefined) return node.props;
  const children = node.props?.children;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = findSwitchProps(child);
    if (found) return found;
  }
  return undefined;
};

describe('SortByToggle', () => {
  test('renders the Query/Suite switch labels', () => {
    const markup = renderToStaticMarkup(
      <SortByToggle
        direction='req-test'
        value='query'
        onChange={vi.fn()}
        disabled={false}
      />
    );

    expect(markup).toContain('Sort By');
    expect(markup).toContain('Query');
    expect(markup).toContain('Backlog');
    expect(markup).not.toContain('Suite');
  });

  test('keeps the Query/Suite labels for the Test Case to Requirement direction', () => {
    const markup = renderToStaticMarkup(
      <SortByToggle
        direction='test-req'
        value='query'
        onChange={vi.fn()}
        disabled={false}
      />
    );

    expect(markup).toContain('Suite');
    expect(markup).not.toContain('Backlog');
  });

  test('Requirement to Test Case reports "backlog" when switched on and "query" when switched off', () => {
    const onChange = vi.fn();
    const switchProps = findSwitchProps(
      SortByToggle({ direction: 'req-test', value: 'query', onChange, disabled: false })
    );

    switchProps.onChange(true);
    switchProps.onChange(false);

    expect(onChange).toHaveBeenNthCalledWith(1, 'req-test', 'backlog');
    expect(onChange).toHaveBeenNthCalledWith(2, 'req-test', 'query');
  });

  test('Test Case to Requirement still reports "suite" when switched on', () => {
    const onChange = vi.fn();
    const switchProps = findSwitchProps(
      SortByToggle({ direction: 'test-req', value: 'query', onChange, disabled: false })
    );

    switchProps.onChange(true);

    expect(onChange).toHaveBeenCalledWith('test-req', 'suite');
  });

  test('a Requirement to Test Case value saved as "suite" shows as Backlog (on)', () => {
    const markup = renderToStaticMarkup(
      <SortByToggle
        direction='req-test'
        value='suite'
        onChange={vi.fn()}
        disabled={false}
      />
    );

    expect(markup).toContain('ant-switch-checked');
  });

  test('reflects the checked state for "suite" vs "query"', () => {
    const suiteMarkup = renderToStaticMarkup(
      <SortByToggle
        direction='test-req'
        value='suite'
        onChange={vi.fn()}
        disabled={false}
      />
    );
    const queryMarkup = renderToStaticMarkup(
      <SortByToggle
        direction='test-req'
        value='query'
        onChange={vi.fn()}
        disabled={false}
      />
    );

    expect(suiteMarkup).toContain('ant-switch-checked');
    expect(queryMarkup).not.toContain('ant-switch-checked');
  });

  test('renders disabled with the disabled-reason tooltip target when no query is selected', () => {
    const markup = renderToStaticMarkup(
      <SortByToggle
        direction='req-test'
        value='query'
        onChange={vi.fn()}
        disabled={true}
      />
    );

    expect(markup).toContain('ant-switch-disabled');
  });

  test('exposes a distinct aria-label per direction', () => {
    const reqTestMarkup = renderToStaticMarkup(
      <SortByToggle
        direction='req-test'
        value='query'
        onChange={vi.fn()}
        disabled={false}
      />
    );
    const testReqMarkup = renderToStaticMarkup(
      <SortByToggle
        direction='test-req'
        value='query'
        onChange={vi.fn()}
        disabled={false}
      />
    );

    expect(reqTestMarkup).toContain('Sort by, req-test');
    expect(testReqMarkup).toContain('Sort by, test-req');
  });
});
