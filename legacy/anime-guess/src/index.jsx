import React from 'react';
import ReactDOM from 'react-dom';
import App from './App';
import OldApp from './old/App';
import Router from './old/Router';

ReactDOM.render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>,
  document.getElementById('root')
);
