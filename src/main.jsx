import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import './index.css'
import TemplateList from './pages/TemplateList.jsx'
import Editor from './pages/Editor.jsx'
import { ToastProvider } from './components/Toast.jsx'

const router = createBrowserRouter([
  { path: '/', element: <TemplateList /> },
  { path: '/templates/:id', element: <Editor /> },
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </React.StrictMode>,
)
