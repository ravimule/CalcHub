import {expect,test} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('search opens a calculator and calculations update',async({page})=>{
  await page.goto('./')
  await expect(page.getByRole('heading',{name:/Numbers, made/})).toBeVisible()
  await page.getByPlaceholder('What do you need to calculate?').fill('monthly instalment')
  await expect(page.getByText('EMI Calculator',{exact:true}).first()).toBeVisible()
  await page.getByText('EMI Calculator',{exact:true}).first().click()
  await expect(page).toHaveURL(/emi-calculator/)
  await expect(page.getByText('Result').first()).toBeVisible()
  await page.getByLabel('Loan amount').fill('1000000')
  await expect(page.locator('.big-result strong')).not.toBeEmpty()
})
test('dark mode and direct static route are accessible',async({page})=>{
  await page.goto('calculators/bmi-calculator/')
  await page.getByLabel('Toggle colour theme').click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  const results=await new AxeBuilder({page}).analyze()
  expect(results.violations).toEqual([])
})
