import React, { useEffect, useState } from 'react';
import { observer } from 'mobx-react';
import {
  Box,
  Button,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormLabel,
  Grid,
  Radio,
  RadioGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { CiLink } from 'react-icons/ci';
import QueryTree from '../common/QueryTree';
import OverlayLoader from '../common/OverlayLoader';
import { selectRelatedItemsQueries } from '../common/table/testContentRequestData';

const defaultSelectedQueries = {
  relatedItemsMode: 'none',
  relatedItemsQuery: null,
};

const RelatedItemsDialog = observer(({ store, sharedQueries, prevRelatedItemsRequest, onRelatedItemsChange }) => {
  const [openDialog, setOpenDialog] = useState(false);
  const [relatedItemsRequest, setRelatedItemsRequest] = useState(prevRelatedItemsRequest);
  const [queryTrees, setQueryTrees] = useState({
    relatedItemsTree: [],
  });

  useEffect(() => {
    if (prevRelatedItemsRequest) setRelatedItemsRequest(prevRelatedItemsRequest);
  }, [prevRelatedItemsRequest]);

  useEffect(() => {
    if (!sharedQueries.acquiredTrees) return;
    const relatedItemsQueries = selectRelatedItemsQueries(sharedQueries.acquiredTrees);

    relatedItemsQueries !== null
      ? setQueryTrees({
          relatedItemsTree: relatedItemsQueries?.relatedItemsTree ? [relatedItemsQueries.relatedItemsTree] : [],
        })
      : setQueryTrees(defaultSelectedQueries);
  }, [sharedQueries.acquiredTrees]);

  const onRelatedItemsQuerySelected = (selectedQuery) => {
    setRelatedItemsRequest((prev) => ({ ...prev, relatedItemsQuery: selectedQuery }));
  };

  const relatedItemsToggles = (
    <Box>
      <FormLabel id='include-related-items-radio'>Based On </FormLabel>
      <RadioGroup
        defaultValue='none'
        row
        name='include-related-items-radio'
        value={relatedItemsRequest.relatedItemsMode}
        onChange={(event) => {
          handleRelatedItemsChange(event.target.value);
        }}
      >
        <FormControlLabel
          value='none'
          label='None'
          control={<Radio />}
        />
        <FormControlLabel
          value='relation'
          label='By Relation'
          control={<Radio />}
        />
        <FormControlLabel
          value='query'
          label='By Query'
          control={<Radio />}
          disabled={
            store.fetchLoadingState().sharedQueriesLoadingState ||
            !queryTrees?.relatedItemsTree ||
            !(queryTrees?.relatedItemsTree?.length > 0)
          }
        />
      </RadioGroup>
    </Box>
  );

  const handleRelatedItemsChange = (value) => {
    if (value === 'query') {
      setRelatedItemsRequest((prev) => ({ ...prev, relatedItemsMode: value }));
    } //In case of None or Linked requirement
    else {
      setRelatedItemsRequest({ ...defaultSelectedQueries, relatedItemsMode: value });
    }
  };

  const handleClickOpen = () => {
    setOpenDialog(true);
  };

  const handleClose = () => {
    // If query mode is selected but no query is chosen, reset to default
    if (relatedItemsRequest.relatedItemsMode === 'query' && !relatedItemsRequest.relatedItemsQuery?.value) {
      const resetRequest = { ...defaultSelectedQueries, relatedItemsMode: 'none' };
      onRelatedItemsChange(resetRequest);
    } else {
      onRelatedItemsChange(relatedItemsRequest);
    }
    setOpenDialog(false);
  };

  return (
    <>
      <Tooltip title='Open Related Items Dialog'>
        <Button
          variant='outlined'
          color='secondary'
          onClick={handleClickOpen}
          startIcon={<CiLink />}
          sx={{
            width: '100%',
            whiteSpace: 'nowrap',
          }}
        >
          Related Items
        </Button>
      </Tooltip>
      <Dialog open={openDialog} onClose={handleClose}>
        <DialogTitle>Related Items Selection</DialogTitle>
        <DialogContent aria-busy={store.fetchLoadingState().sharedQueriesLoadingState || undefined}>
          <Box sx={{ position: 'relative' }}>
            <OverlayLoader
              loading={store.fetchLoadingState().sharedQueriesLoadingState}
              text='Loading queries...'
            />
            <Grid
              container
              spacing={2}
              alignItems='center'
              justifyContent='center'
            >
              <Grid size={12}>{relatedItemsToggles}</Grid>
              <Grid size={12}>
                <Collapse
                  in={relatedItemsRequest.relatedItemsMode === 'query'}
                  timeout='auto'
                  unmountOnExit
                >
                  <Box>
                    <Typography variant='subtitle1'>Select a Query</Typography>
                    <QueryTree
                      data={queryTrees.relatedItemsTree}
                      prevSelectedQuery={relatedItemsRequest.relatedItemsQuery}
                      onSelectedQuery={onRelatedItemsQuerySelected}
                      queryType='related-items'
                      isLoading={store.fetchLoadingState().sharedQueriesLoadingState}
                    />
                  </Box>
                </Collapse>
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>OK</Button>
        </DialogActions>
      </Dialog>
    </>
  );
});

export default RelatedItemsDialog;
