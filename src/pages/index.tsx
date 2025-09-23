import { useState } from 'react'
import {
  useQuery,
  queryOptions,
  useMutation,
  useQueryClient,
  keepPreviousData,
  dehydrate,
  QueryClient,
} from '@tanstack/react-query'
import { Todo, ITodo } from '../components/Todo'
import { fetchTodos, postTodo } from '@/api/todos'

interface IProps {
  todos: ITodo[]
  hasMore: boolean
}


export async function getServerSideProps() {
  const queryClient = new QueryClient()

  await queryClient.prefetchQuery({
    queryKey: ['todos'],
    queryFn: () => fetchTodos(),
  })

  return { props: { dehydratedState: dehydrate(queryClient) } }
}

export default function Home({ dehydratedState }) {
  const [newTodo, setNewTodo] = useState('')
  const [page, setPage] = useState(1)

  // console.log(dehydratedState)
  // console.log('dehydratedState', dehydratedState.queries[0].state.data)

  const queryClient = useQueryClient()

  const todosQueryOptions = () =>
    queryOptions({
      // When a key (in this case a variable) changes,
      // a new request is made to the server, and therefore a new cache.
      queryKey: ['todos', page],
      queryFn: () => fetchTodos(page),
      // keepPreviousData allows you to use the previous state
      // as a placeholder before uploading new data,
      // thereby ensuring a seamless transition through the pages.
      // placeholderData: keepPreviousData,
    })

  const { isPending, error, data, isPlaceholderData } =
    useQuery(todosQueryOptions())

  const todosMutation = useMutation({
    mutationFn: postTodo,
    onMutate: async (newTodo) => {
      // we cancel all requests for the 'todos' key,
      // because in side effects onMutate, we forcibly,
      // without waiting for a response from the server,
      // change the contents of todos to optimisticTodos
      // using the previous state + recent changes.
      // await queryClient.cancelQueries({ queryKey: ['todos'] })

      const previousTodos: IProps = queryClient.getQueryData(['todos', page])
      console.log('previousTodos:', previousTodos)
      console.log('newTodo:', newTodo)

      const optimisticTodos: ITodo[] = [
        {
          id: 12398,
          title: newTodo,
          completed: false,
        },
        ...previousTodos.todos,
      ]

      queryClient.setQueryData(['todos'], optimisticTodos)

      return { previousTodos }
    },
    onError: (err, newTodo, context) => {
      // If the mutation failed, we use the context returned from onMutate to roll back.
      queryClient.setQueryData(['todos'], context.previousTodos)
    },
    onSuccess: async (data) => {
      // queryClient.setQueryData(['todos'], data.data.todos)
      queryClient.invalidateQueries({ queryKey: ['todos'] })
    },
  })

  const createTodo = (e) => {
    e.preventDefault()
    todosMutation.mutate(newTodo)
    setNewTodo('')
  }

  if (isPending) return <>Loading...</>
  if (error) return <>Error!</>

  return (
    <div
      className="container sm mx-auto pt-32 text-4xl 
        font-mono bg-[url('/yt-header_sz.png')] 
        bg-[length:350px_90px] bg-no-repeat bg-top"
    >
      <div className="flex m-2 justify-between">
        <div className="flex">
          <button
            onClick={() => setPage((page) => page - 1)}
            disabled={page === 1}
          >
            {'\u2190'}
          </button>
          <button
            onClick={() => setPage((page) => page + 1)}
            disabled={isPlaceholderData || !data?.hasMore}
          >
            {'\u2192'}
          </button>
        </div>
        <div>Current page: {page}</div>
      </div>
      <form onSubmit={createTodo} className="flex justify-center m-2 gap-2">
        <input
          name="todoName"
          className="flex-auto border-solid border-2 border-gray-500 rounded-xs"
          type="text"
          value={newTodo}
          onChange={(e) => setNewTodo(e.target.value)}
        />
        <button
          type="submit"
          className="text-xl p-2 border-solid border-2 border-gray-500 rounded-xs"
        >
          Create todo
        </button>
      </form>
      {/* {todosMutation.isPending && <>Pending...</>} */}
      {/* {todosMutation.isPending && <>{todosMutation.variables}</>} */}
      {data.todos.map((todo: ITodo) => (
        <Todo
          key={todo.id}
          id={todo.id}
          title={todo.title}
          completed={todo.completed}
        />
      ))}
    </div>
  )
}
