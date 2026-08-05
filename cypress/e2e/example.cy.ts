describe('Example Test', () => {
  it('should visit the app', () => {
    cy.visit('/')
    cy.contains('h1', 'Welcome').should('be.visible')
  })
})