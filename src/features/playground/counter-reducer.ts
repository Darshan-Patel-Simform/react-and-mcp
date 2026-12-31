export interface CounterState { value: number; history: number[] }
export type CounterAction = { type: 'add'; amount: number } | { type: 'undo' }

export const initialCounter: CounterState = { value: 0, history: [] }

export function counterReducer(state: CounterState, action: CounterAction): CounterState {
  switch (action.type) {
    case 'add':
      return { value: state.value + action.amount, history: [...state.history, state.value] }
    case 'undo': {
      const previous = state.history.at(-1)
      return previous === undefined ? state : { value: previous, history: state.history.slice(0, -1) }
    }
  }
}
