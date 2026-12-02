import {act, renderHook} from '@testing-library/react-native';

import useReportActionFeedback from '@hooks/useReportActionFeedback';

import {clearPendingExpenseAction} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportMetadata} from '@src/types/onyx';

let mockMetadata: ReportMetadata = {};
let mockBlocked = false;
const REPORT_ID = '101';
const mockReportMetadataKey = `${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT_ID}`;

jest.mock('@libs/HapticFeedback', () => ({longPress: jest.fn()}));
jest.mock('@libs/ReportActionsUtils', () => ({getMostRecentActiveDEWApproveFailedAction: () => mockBlocked}));
jest.mock('@userActions/IOU/ReportWorkflow', () => ({clearPendingExpenseAction: jest.fn()}));
jest.mock('react-native-onyx', () => ({
    ...jest.requireActual('react-native-onyx'),
    __esModule: true,
    useOnyx: (key: string, {selector}: {selector: (value: unknown) => unknown}) => [selector(key === mockReportMetadataKey ? mockMetadata : {})],
}));

describe('useReportActionFeedback', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        mockMetadata = {};
        mockBlocked = false;
    });

    it('dismisses an approval without a Pay button and independently dismisses payment and submission', () => {
        const {result} = renderHook(() => useReportActionFeedback(REPORT_ID));
        act(() => result.current.startApprovedAnimation());
        expect(result.current.feedback?.action).toBe('approve');
        act(() => jest.advanceTimersByTime(CONST.REPORT_ACTION_FEEDBACK_DURATION));
        expect(result.current.feedback).toBeUndefined();

        act(() => result.current.startAnimation());
        expect(result.current.feedback?.action).toBe('pay');
        act(() => result.current.startSubmittingAnimation(undefined, true));
        expect(result.current.feedback).toMatchObject({action: 'submit', markedAsDone: true});
        act(() => jest.advanceTimersByTime(CONST.REPORT_ACTION_FEEDBACK_DURATION));
        expect(result.current.feedback).toBeUndefined();
    });

    it('waits for this request even if a previous approval already succeeded', () => {
        mockMetadata.lastExpenseValidation = {completedID: 'old', successfulID: 'old'};
        const {result, rerender} = renderHook(() => useReportActionFeedback(REPORT_ID));
        act(() => result.current.startApprovedAnimation('current'));
        act(() => jest.advanceTimersByTime(CONST.REPORT_ACTION_FEEDBACK_DURATION));
        expect(result.current.isFeedbackLoading).toBe(true);
        mockMetadata.lastExpenseValidation = {completedID: 'current', successfulID: 'current'};
        rerender({});
        expect(result.current.isFeedbackLoading).toBe(false);
        expect(result.current.feedback?.action).toBe('approve');
        act(() => jest.advanceTimersByTime(CONST.REPORT_ACTION_FEEDBACK_DURATION));
        expect(result.current.feedback).toBeUndefined();
    });

    it.each([false, true])('dismisses failed or workflow-blocked approvals (API success %s)', (succeeded) => {
        const {result, rerender} = renderHook(() => useReportActionFeedback(REPORT_ID));
        act(() => result.current.startApprovedAnimation('request'));
        mockBlocked = succeeded;
        mockMetadata.lastExpenseValidation = {completedID: 'request', successfulID: succeeded ? 'request' : 'previous'};
        rerender({});
        expect(result.current.feedback).toBeUndefined();
    });

    it('clears a failed submission and ignores a late reply after cancel', () => {
        const {result, rerender} = renderHook(() => useReportActionFeedback(REPORT_ID));
        act(() => result.current.startSubmittingAnimation('first'));
        mockMetadata.lastExpenseValidation = {completedID: 'first'};
        rerender({});
        expect(result.current.feedback).toBeUndefined();
        expect(clearPendingExpenseAction).toHaveBeenCalledWith(REPORT_ID);
        act(() => result.current.startSubmittingAnimation('second'));
        act(() => result.current.stopAnimation());
        mockMetadata.lastExpenseValidation = {completedID: 'second', successfulID: 'second'};
        rerender({});
        expect(result.current.feedback).toBeUndefined();
    });
});
