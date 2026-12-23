import React from "react";
import ItemList from "./ItemList";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import RecipeForm from "./RecipeForm";
import LoginPage from "./Login";
import Homepage from "./Homepage";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="recipe/:id" element={<ItemList />} />
          <Route path="recipe/create" element={<RecipeForm />} />
          <Route path="recipe/:id/edit" element={<RecipeForm />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="/" element={<Homepage/>} />
        </Routes>
      </BrowserRouter>
      
    </div>
  );
}

export default App;