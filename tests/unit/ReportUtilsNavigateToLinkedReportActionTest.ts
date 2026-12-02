import Navigation from '@libs/Navigation/Navigation';
import {navigateToLinkedReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report, ReportAction} from '@src/types/onyx';

import {StackActions} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockGetRootState = jest.fn();
const mockDispatch = jest.fn();
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {setNavigationActionToMicrotaskQueue: jest.fn(), setParams: jest.fn(), goBack: jest.fn(), navigate: jest.fn()},
    navigationRef: {current: {getRootState: () => mockGetRootState(), dispatch: (action: unknown) => mockDispatch(action)}},
}));

const parent = createMock<Report>({reportID: '10', type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 1});
const thread = createMock<Report>({reportID: '20', parentReportID: parent.reportID, parentReportActionID: '11'});
const expenseAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    reportActionID: '11',
    childReportID: thread.reportID,
    message: [{type: 'COMMENT', html: 'Expense', text: 'Expense'}],
    originalMessage: {IOUTransactionID: '15', IOUReportID: parent.reportID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 100, currency: CONST.CURRENCY.USD},
});
const comment = createMock<ReportAction>({reportActionID: '21', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
const ancestor = {report: thread, reportAction: comment, shouldDisplayNewMarker: false};

function openAncestor(reportIDs: string[]) {
    const routes = reportIDs.map((reportID) => ({key: `screen-${reportID}`, name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID}}));
    mockGetRootState.mockReturnValue({routes: [{name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, state: {key: 'panel', index: routes.length - 1, routes}}]});
    navigateToLinkedReportAction(ancestor, true, true, false);
}

describe('navigateToLinkedReportAction in the expense panel', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}${parent.reportID}`]: parent,
            [`${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`]: thread,
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parent.reportID}`]: {[expenseAction.reportActionID]: expenseAction},
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`]: {[comment.reportActionID]: comment},
        });
        await waitForBatchedUpdates();
    });

    it.each([
        {level: 'direct', replyIDs: ['30']},
        {level: 'nested', replyIDs: ['30', '40']},
    ])('returns from a $level reply to the expense with its comment selected', ({replyIDs}) => {
        // Given the expense was opened under the parent ID, and the clicked comment belongs to its only transaction
        // When the user follows the ancestor link from a reply or a reply to a reply
        openAncestor([parent.reportID, ...replyIDs]);

        // Then the existing screen loads the comment's owner and all intervening replies leave the stack
        expect(Navigation.setParams).toHaveBeenCalledWith({reportID: thread.reportID, reportActionID: comment.reportActionID}, 'screen-10', 'panel');
        if (replyIDs.length === 1) {
            expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        } else {
            expect(mockDispatch).toHaveBeenCalledWith({...StackActions.pop(replyIDs.length), target: 'panel'});
        }
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('only updates the anchor when the underlying route already owns the comment', () => {
        // Given the transaction thread was opened directly
        // When the user follows a comment link from a reply
        openAncestor([thread.reportID, '30']);

        // Then the existing route keeps its identity
        expect(Navigation.setParams).toHaveBeenCalledWith({reportActionID: comment.reportActionID}, 'screen-20', 'panel');
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it('opens the thread separately if only one of several expenses has loaded', async () => {
        // Given the server reports two transactions while the action cache still holds just the first
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parent.reportID}`, {transactionCount: 2});
        await waitForBatchedUpdates();

        // When the user opens the ancestor
        openAncestor([parent.reportID, '30']);

        // Then the multi-expense report stays available on Back
        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_REPORT.getRoute({reportID: thread.reportID, reportActionID: comment.reportActionID, backTo: SCREENS.RIGHT_MODAL.SEARCH_REPORT}),
        );
    });
});
