import React, { useState } from 'react';
import {
  Box,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemButton,
  ListItemIcon,
  Collapse,
} from '@mui/material';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import AttachmentsGuideDetails from './AttachmentsGuideDetails';

const STDGuide = () => {
  const [openAttachments, setOpenAttachments] = useState(false);
  const [openRequirements, setOpenRequirements] = useState(false);
  const [openTraceAnalysis, setOpenTraceAnalysis] = useState(false);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant='h5' sx={{ fontWeight: 600, mb: 2 }}>
        STD Document Guide
      </Typography>
      <List disablePadding>
        <ListItem>
          <ListItemText
            primary='Generate STD for Manual Formal Testing (Hard Copy)'
            secondary='Retrieve the STD document for manual formal testing.'
          />
        </ListItem>
        <ListItem>
          <ListItemText
            primary='Automatic Flattening'
            secondary='Flatten single-suite test cases is handled automatically when exactly one suite is selected.'
          />
        </ListItem>

        <ListItemButton onClick={() => setOpenAttachments((prev) => !prev)}>
          <ListItemIcon>{openAttachments ? <ExpandLess /> : <ExpandMore />}</ListItemIcon>
          <ListItemText
            primary='Attachments & Evidence'
            secondary='Control how attachments are embedded in the STD.'
          />
        </ListItemButton>
        <Collapse in={openAttachments} timeout='auto' unmountOnExit>
          <List component='div' disablePadding>
            <AttachmentsGuideDetails
              docLabel='STD'
              placement='Step-level images appear in the test procedure table; test-level images appear after the procedure.'
            />
          </List>
        </Collapse>

        <ListItemButton onClick={() => setOpenRequirements((prev) => !prev)}>
          <ListItemIcon>{openRequirements ? <ExpandLess /> : <ExpandMore />}</ListItemIcon>
          <ListItemText
            primary='Requirements Section'
            secondary='Include or exclude the requirements table.'
          />
        </ListItemButton>
        <Collapse in={openRequirements} timeout='auto' unmountOnExit>
          <List component='div' disablePadding>
            <ListItem sx={{ pl: 6 }}>
              <ListItemText
                primary='Include Customer ID'
                secondary='Adds the Customer ID column to the requirements table.'
              />
            </ListItem>
          </List>
        </Collapse>

        <ListItem>
          <ListItemText
            primary='Include Related Items'
            secondary='Include linked Work Items in the STD document. These can be added either by relationship or by using queries.'
          />
        </ListItem>
        <ListItem>
          <ListItemText
            primary='Suite-Specific Selection'
            secondary='You may select one or more suites in the chosen test plan.'
          />
        </ListItem>

        <ListItemButton onClick={() => setOpenTraceAnalysis((prev) => !prev)}>
          <ListItemIcon>{openTraceAnalysis ? <ExpandLess /> : <ExpandMore />}</ListItemIcon>
          <ListItemText
            primary='Trace Analysis Options'
            secondary='Include or exclude trace analysis appendices.'
          />
        </ListItemButton>
        <Collapse in={openTraceAnalysis} timeout='auto' unmountOnExit>
          <List component='div' disablePadding>
            <ListItem sx={{ pl: 6 }}>
              <ListItemText
                primary='No Trace'
                secondary='Exclude trace analysis.'
              />
            </ListItem>
            <ListItem sx={{ pl: 6 }}>
              <ListItemText
                primary='Based on Linked Requirements'
                secondary='Fetch trace analysis using linked requirement relationships.'
              />
            </ListItem>
            <ListItem sx={{ pl: 6 }}>
              <ListItemText
                primary='Based on Queries'
                secondary='Fetch trace analysis and covered requirements using saved queries.'
              />
            </ListItem>
            <ListItem sx={{ pl: 6 }}>
              <ListItemText
                primary='Column Settings'
                secondary='Rename, show/hide, or reorder columns independently for each query (Req → TC and TC → Req). Settings are per-query and per-side (Requirement / Test Case). Columns are refreshed from ADO each time you select a query.'
              />
            </ListItem>
            <ListItem sx={{ pl: 6 }}>
              <ListItemText
                primary='Sort By (Query mode only)'
                secondary='Set independently for each direction (Req → TC and TC → Req). Query: rows follow the order defined by the selected query. TC → Req: Suite orders the rows by the suite order used in the generated test description. Req → TC: Backlog orders the requirements like the backlog (Stack Rank ascending, then ID ascending); the test cases linked to each requirement follow the suite order.'
              />
            </ListItem>
          </List>
        </Collapse>
      </List>
    </Box>
  );
};

export default STDGuide;
